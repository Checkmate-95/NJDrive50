package com.njdrive50.app

/**
 * Local account-association checks for native drive access.
 *
 * Callers must supply the current authenticated account UID, not a UID
 * copied from a restored drive. This comparison does not authenticate
 * Firebase credentials; it guards access to local drive evidence.
 *
 * Unknown ownership is never assigned to the current account.
 * Error messages deliberately exclude account identifiers.
 */
internal object DriveOwnership {

    internal class AccessException(
        val code: String,
        message: String
    ) : Exception(message)

    /**
     * Classifies retained unfinished evidence for a device-level Stop prompt.
     * This never proves ownership, assigns an account, or permits data reads.
     * A temporary storage failure must not be mistaken for a legacy record.
     */
    fun requiresOwnershipReview(
        driveId: String,
        startedAtMs: Long,
        read: DriveRuntimeRead
    ): Boolean = when (read) {
        DriveRuntimeRead.Missing, is DriveRuntimeRead.Corrupt -> true
        is DriveRuntimeRead.Valid ->
            read.state.driveId != driveId ||
                read.state.startedAtMs != startedAtMs ||
                read.state.ownerUserId.isNullOrBlank()
        is DriveRuntimeRead.Unavailable -> throw AccessException(
            "RUNTIME_UNAVAILABLE", "Saved drive metadata could not be read. Try again."
        )
    }

    fun requireOwnedRuntime(
        driveId: String,
        userId: String?,
        read: DriveRuntimeRead,
        expectedStartedAtMs: Long? = null
    ): DriveRuntimeState {
        if (userId.isNullOrBlank()) {
            throw AccessException(
                "AUTH_REQUIRED",
                "Sign in before accessing native drive data."
            )
        }

        if (driveId.isBlank()) {
            throw AccessException(
                "INVALID_ARGUMENT",
                "driveId is required."
            )
        }

        val state = when (read) {
            is DriveRuntimeRead.Valid -> read.state

            DriveRuntimeRead.Missing -> throw AccessException(
                "OWNER_UNKNOWN",
                "Saved drive ownership is unavailable."
            )

            is DriveRuntimeRead.Corrupt -> throw AccessException(
                "RUNTIME_INVALID",
                "Saved drive metadata is invalid."
            )

            is DriveRuntimeRead.Unavailable -> throw AccessException(
                "RUNTIME_UNAVAILABLE",
                "Saved drive metadata could not be read."
            )
        }

        if (
            state.driveId != driveId ||
            (
                expectedStartedAtMs != null &&
                    state.startedAtMs != expectedStartedAtMs
            )
        ) {
            throw AccessException(
                "RUNTIME_INVALID",
                "Saved metadata does not match this drive."
            )
        }

        val owner = state.ownerUserId
        if (owner.isNullOrBlank()) {
            throw AccessException(
                "OWNER_UNKNOWN",
                "Saved drive ownership is unavailable."
            )
        }

        if (owner != userId) {
            throw AccessException(
                "OWNER_MISMATCH",
                "This drive belongs to a different account."
            )
        }

        return state
    }
}

/** A local account boundary, not Firebase credential authentication. */
internal data class DriveAccountSnapshot(val userId: String?, val revision: String)

/**
 * Persisted separately from drive records and account-scoped drive deletion.
 * A new transition invalidates old requests before its disk write begins.
 * Writes run on IO; reads share one process coordinator across plugin/service.
 */
internal class DriveAccountContextStore(
    private val readRecord: () -> String?,
    private val writeRecord: (String) -> Boolean,
    private val coordinator: Coordinator = Coordinator()
) {
    internal class Coordinator {
        var pending: DriveAccountSnapshot? = null
    }

    companion object {
        private const val PREFERENCES_NAME = "njdrive50_account_context"
        private const val KEY = "account"
        private val processCoordinator = Coordinator()
    }

    constructor(context: android.content.Context) : this(
        context.applicationContext.getSharedPreferences(
            PREFERENCES_NAME, android.content.Context.MODE_PRIVATE
        ), processCoordinator
    )

    private constructor(
        preferences: android.content.SharedPreferences,
        coordinator: Coordinator
    ) : this(
        { preferences.getString(KEY, null) },
        { value -> preferences.edit().putString(KEY, value).commit() },
        coordinator
    )

    fun begin(userId: String?): DriveAccountSnapshot = synchronized(coordinator) {
        require(userId == null || userId.isNotBlank())
        val pending = coordinator.pending
        if (pending != null && pending.userId == userId) return@synchronized pending
        val saved = try { readSaved() } catch (_: Exception) { null }
        // A routine same-account callback must not interrupt recording.
        if (pending == null && saved != null && saved.userId == userId) return@synchronized saved
        DriveAccountSnapshot(userId, java.util.UUID.randomUUID().toString()).also {
            coordinator.pending = it
        }
    }

    fun persist(snapshot: DriveAccountSnapshot): Boolean = synchronized(coordinator) {
        if (coordinator.pending != snapshot) {
            return@synchronized coordinator.pending == null && readSaved() == snapshot
        }
        try {
            val value = org.json.JSONObject().apply {
                put("version", 1)
                put("userId", snapshot.userId ?: org.json.JSONObject.NULL)
                put("revision", snapshot.revision)
            }.toString()
            if (!writeRecord(value)) throw IllegalStateException("Persistence failed.")
        } catch (_: Exception) {
            // Keep pending: old commands remain blocked until a successful retry.
            throw DriveOwnership.AccessException(
                "ACCOUNT_CONTEXT_UNAVAILABLE", "Native account context could not be saved. Retry account setup."
            )
        }
        coordinator.pending = null
        true
    }

    fun current(): DriveAccountSnapshot = synchronized(coordinator) {
        if (coordinator.pending != null) throw DriveOwnership.AccessException(
            "ACCOUNT_CONTEXT_CHANGED", "Native account context is changing. Retry after account setup."
        )
        readSaved() ?: throw DriveOwnership.AccessException(
            "AUTH_REQUIRED", "Open NJDrive50 to confirm the signed-in account."
        )
    }

    fun requireCurrent(userId: String?, revision: String? = null): DriveAccountSnapshot {
        if (userId.isNullOrBlank()) throw DriveOwnership.AccessException(
            "AUTH_REQUIRED", "Sign in before changing a native drive."
        )
        val saved = current()
        if (saved.userId != userId) throw DriveOwnership.AccessException(
            if (saved.userId == null) "AUTH_REQUIRED" else "OWNER_MISMATCH",
            "The signed-in account changed. Refresh native drive state."
        )
        if (revision != null && saved.revision != revision) throw DriveOwnership.AccessException(
            "ACCOUNT_CONTEXT_CHANGED", "This request belongs to an earlier account context. Try again."
        )
        return saved
    }

    fun recordingAllowed(ownerUserId: String?): Boolean = try {
        requireCurrent(ownerUserId)
        true
    } catch (_: Exception) { false }

    private fun readSaved(): DriveAccountSnapshot? {
        try {
            val raw = readRecord() ?: return null
            val json = org.json.JSONObject(raw)
            require(json.getInt("version") == 1 && json.has("userId"))
            val userId = if (json.isNull("userId")) null else json.getString("userId")
            val revision = json.getString("revision")
            require((userId == null || userId.isNotBlank()) && revision.isNotBlank())
            return DriveAccountSnapshot(userId, revision)
        } catch (_: Exception) {
            throw DriveOwnership.AccessException(
                "ACCOUNT_CONTEXT_UNAVAILABLE", "Native account context could not be read. Retry account setup."
            )
        }
    }
}
