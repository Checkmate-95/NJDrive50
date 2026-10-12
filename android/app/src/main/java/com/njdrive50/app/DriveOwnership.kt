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