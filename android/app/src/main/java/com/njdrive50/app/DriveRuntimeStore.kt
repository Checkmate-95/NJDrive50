package com.njdrive50.app

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/**
 * A completed pause uses the half-open interval:
 * [startedAtMs, endedAtMs).
 */
data class DrivePauseInterval(
    val startedAtMs: Long,
    val endedAtMs: Long
)

data class DriveRuntimeState(
    val driveId: String,
    val startedAtMs: Long,
    val lastHeartbeatAtMs: Long,
    val pausedAtMs: Long? = null,
    val completedPauses: List<DrivePauseInterval> = emptyList(),
    val ownerUserId: String? = null
) {
    val isPaused: Boolean
        get() = pausedAtMs != null
}

sealed class DriveRuntimeRead {
    object Missing : DriveRuntimeRead()

    data class Valid(
        val state: DriveRuntimeState
    ) : DriveRuntimeRead()

    data class Corrupt(
        val reason: String
    ) : DriveRuntimeRead()

    data class Unavailable(
        val reason: String
    ) : DriveRuntimeRead()
}

/**
 * Runtime metadata stored independently of the Room schema.
 *
 * Call storage methods from Dispatchers.IO.
 * Serialize mutations through the service command queue.
 *
 * The service must throttle heartbeat writes. Persist pause/resume
 * transitions immediately, but do not save on every GPS fix.
 */
class DriveRuntimeStore(
    private val preferences: SharedPreferences
) {

    companion object {
        private const val PREFERENCES_NAME = "njdrive50_drive_runtime"
        private const val KEY_PREFIX = "drive:"
        private const val FORMAT_VERSION = 1

        const val HEARTBEAT_WRITE_INTERVAL_MS = 30_000L
    }

    constructor(context: Context) : this(
        context.applicationContext.getSharedPreferences(
            PREFERENCES_NAME,
            Context.MODE_PRIVATE
        )
    )

    /**
     * Returns an explicit outcome without deleting or replacing
     * invalid stored data.
     */
    fun readSafely(driveId: String): DriveRuntimeRead {
        if (driveId.isBlank()) {
            return DriveRuntimeRead.Corrupt("driveId is required.")
        }

        val stored: String? = try {
            preferences.getString(key(driveId), null)
        } catch (_: ClassCastException) {
            return DriveRuntimeRead.Corrupt(
                "Drive runtime record is not stored as text."
            )
        } catch (_: Exception) {
            return DriveRuntimeRead.Unavailable(
                "Drive runtime storage could not be read."
            )
        }

        if (stored == null) {
            return DriveRuntimeRead.Missing
        }

        return try {
            DriveRuntimeRead.Valid(parse(driveId, stored))
        } catch (_: Exception) {
            // Do not return raw JSON or parsing messages that might
            // expose account identifiers in logs.
            DriveRuntimeRead.Corrupt(
                "Drive runtime record is invalid or unsupported."
            )
        }
    }

    /**
     * Saves synchronously and throws if persistence fails.
     *
     * Only the heartbeat is normalized here. The service must create
     * ordered pause timestamps and handle clock changes explicitly.
     */
    fun save(state: DriveRuntimeState) {
        val heartbeatFloor = maxOf(
            state.startedAtMs,
            state.pausedAtMs ?: state.startedAtMs,
            state.completedPauses.maxOfOrNull {
                it.endedAtMs
            } ?: state.startedAtMs
        )

        val normalized = state.copy(
            lastHeartbeatAtMs = maxOf(
                state.lastHeartbeatAtMs,
                heartbeatFloor
            ),
            completedPauses = state.completedPauses.toList()
        )

        validate(normalized)

        val pausesJson = JSONArray()

        for (pause in normalized.completedPauses) {
            pausesJson.put(
                JSONObject().apply {
                    put("startedAtMs", pause.startedAtMs)
                    put("endedAtMs", pause.endedAtMs)
                }
            )
        }

        val json = JSONObject().apply {
            put("formatVersion", FORMAT_VERSION)
            put("driveId", normalized.driveId)
            put("startedAtMs", normalized.startedAtMs)
            put("lastHeartbeatAtMs", normalized.lastHeartbeatAtMs)
            put("pausedAtMs", normalized.pausedAtMs ?: JSONObject.NULL)
            put("completedPauses", pausesJson)
            put("ownerUserId", normalized.ownerUserId ?: JSONObject.NULL)
        }

        check(
            preferences.edit()
                .putString(key(normalized.driveId), json.toString())
                .commit()
        ) {
            "Could not persist drive runtime state."
        }
    }

    /**
     * Includes IDs whose stored record is corrupt, allowing the caller
     * to reconcile them with Room and explicitly remove orphan records.
     */
    fun listDriveIds(): List<String> {
        return preferences.all.keys
            .filter { it.startsWith(KEY_PREFIX) }
            .map { it.removePrefix(KEY_PREFIX) }
            .sorted()
    }

    fun delete(driveId: String) {
        require(driveId.isNotBlank()) {
            "driveId is required."
        }

        check(
            preferences.edit()
                .remove(key(driveId))
                .commit()
        ) {
            "Could not delete drive runtime state."
        }
    }

    /**
     * The caller must coordinate this with Room deletion and prevent
     * concurrent recording or new drive starts.
     *
     * SharedPreferences and Room do not share a transaction.
     * Failed or interrupted cleanup must be retried/reconciled.
     */
    fun deleteAll() {
        check(preferences.edit().clear().commit()) {
            "Could not delete all drive runtime state."
        }
    }

    private fun key(driveId: String): String {
        return KEY_PREFIX + driveId
    }

    private fun parse(
        driveId: String,
        stored: String
    ): DriveRuntimeState {
        val json = JSONObject(stored)

        require(json.getInt("formatVersion") == FORMAT_VERSION) {
            "Unsupported drive runtime format."
        }
        require(json.getString("driveId") == driveId) {
            "Drive runtime ID does not match its storage key."
        }
        require(json.has("pausedAtMs") && json.has("ownerUserId")) {
            "Required drive runtime fields are missing."
        }

        val pausesJson = json.getJSONArray("completedPauses")
        val pauses = mutableListOf<DrivePauseInterval>()

        for (index in 0 until pausesJson.length()) {
            val pause = pausesJson.getJSONObject(index)

            pauses.add(
                DrivePauseInterval(
                    startedAtMs = pause.getLong("startedAtMs"),
                    endedAtMs = pause.getLong("endedAtMs")
                )
            )
        }

        val state = DriveRuntimeState(
            driveId = driveId,
            startedAtMs = json.getLong("startedAtMs"),
            lastHeartbeatAtMs = json.getLong("lastHeartbeatAtMs"),
            pausedAtMs = if (json.isNull("pausedAtMs")) {
                null
            } else {
                json.getLong("pausedAtMs")
            },
            completedPauses = pauses.toList(),
            ownerUserId = if (json.isNull("ownerUserId")) {
                null
            } else {
                json.getString("ownerUserId")
            }
        )

        validate(state)
        return state
    }

    private fun validate(state: DriveRuntimeState) {
        require(state.driveId.isNotBlank()) {
            "Drive runtime ID is required."
        }
        require(state.startedAtMs > 0L) {
            "Drive start time must be valid."
        }
        require(state.lastHeartbeatAtMs >= state.startedAtMs) {
            "Drive heartbeat cannot precede its start."
        }
        require(
            state.ownerUserId == null ||
                state.ownerUserId.isNotBlank()
        ) {
            "Drive owner must be null or a nonblank user ID."
        }

        var previousEndMs = state.startedAtMs

        for (pause in state.completedPauses) {
            require(pause.startedAtMs >= previousEndMs) {
                "Pause intervals must be ordered and cannot overlap."
            }
            require(pause.endedAtMs >= pause.startedAtMs) {
                "Pause end cannot precede its start."
            }
            require(pause.endedAtMs <= state.lastHeartbeatAtMs) {
                "Pause end cannot follow the latest heartbeat."
            }

            previousEndMs = pause.endedAtMs
        }

        state.pausedAtMs?.let { pausedAtMs ->
            require(pausedAtMs >= previousEndMs) {
                "Current pause cannot overlap a completed pause."
            }
            require(pausedAtMs <= state.lastHeartbeatAtMs) {
                "Current pause cannot follow the latest heartbeat."
            }
        }
    }
}

/**
 * Proof held only by the command that created a session. Never reconstruct
 * this proof from an old paused session or from an absence of GPS points.
 */
internal class DriveStartAttempt(
    val driveId: String,
    val startedAtMs: Long,
    val ownerUserId: String?,
    private val createdHere: Boolean
) {
    private var recordingStarted = false

    fun markRecordingStarted() { recordingStarted = true }

    fun mayDiscard(
        session: com.njdrive50.app.db.DriveSessionEntity?,
        pointCount: Long,
        finalizedExists: Boolean,
        read: DriveRuntimeRead
    ): Boolean {
        if (!createdHere || recordingStarted || ownerUserId.isNullOrBlank() ||
            pointCount != 0L || finalizedExists || session == null ||
            session.driveId != driveId || session.startedAtMs != startedAtMs ||
            session.status != "ACTIVE" || session.endedAtMs != null) return false
        return when (read) {
            // A failed initial metadata save is safe only with this fresh proof.
            DriveRuntimeRead.Missing -> true
            is DriveRuntimeRead.Valid -> {
                val state = read.state
                state.driveId == driveId && state.startedAtMs == startedAtMs &&
                    state.ownerUserId == ownerUserId &&
                    state.lastHeartbeatAtMs >= startedAtMs &&
                    state.pausedAtMs == startedAtMs && state.completedPauses.isEmpty()
            }
            is DriveRuntimeRead.Corrupt, is DriveRuntimeRead.Unavailable -> false
        }
    }
}
