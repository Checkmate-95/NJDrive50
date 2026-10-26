package com.njdrive50.app

import android.os.SystemClock
import androidx.room.withTransaction
import com.njdrive50.app.db.DriveDatabase
import com.njdrive50.app.db.DriveDistanceTracker
import com.njdrive50.app.db.DrivePointEntity
import com.njdrive50.app.db.DriveSessionEntity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Read-only bridge between live service snapshots and durable evidence.
 *
 * Call read() from the plugin's Main coroutine.
 *
 * This reader never starts, pauses, resumes, stops, or finalizes a drive.
 * It never publishes reconstructed evidence into DriveLiveState.
 *
 * ROOM results describe saved evidence, not current service health.
 * An unfinished ROOM result requires reconciliation before recording
 * commands or JavaScript fallback actions are attempted.
 */
internal object DriveLiveReader {

    private const val MAX_LIVE_SNAPSHOT_AGE_MS = 5_000L
    private const val MAX_READ_ATTEMPTS = 3

    internal class StateChangingException : Exception(
        "Native drive state is changing. Refresh native state."
    )

    internal data class SavedEvidence(
        val sessionCount: Int,
        val session: DriveSessionEntity? = null,
        val runtimeRead: DriveRuntimeRead? = null,
        val points: List<DrivePointEntity> = emptyList()
    )

    suspend fun read(
        database: DriveDatabase,
        runtimeStore: DriveRuntimeStore
    ): Map<String, Any?> = readFromSources(
        readSnapshot = { DriveLiveState.read() },
        nowElapsedMs = { SystemClock.elapsedRealtime() },
        readSavedFields = { before ->
            withContext(Dispatchers.IO) {
                val evidence = database.withTransaction {
                    val dao = database.driveDao()
                    val sessions = dao.getActiveSessions()

                    if (sessions.size != 1) {
                        SavedEvidence(sessionCount = sessions.size)
                    } else {
                        val session = sessions.single()
                        val runtimeBefore =
                            runtimeStore.readSafely(session.driveId)
                        val points =
                            dao.getPointsForDrive(session.driveId)
                        val runtimeAfter =
                            runtimeStore.readSafely(session.driveId)

                        // Preferences and Room do not share a transaction.
                        // Retry if runtime metadata changed during the read.
                        if (runtimeBefore != runtimeAfter) {
                            null
                        } else {
                            SavedEvidence(
                                sessionCount = 1,
                                session = session,
                                runtimeRead = runtimeAfter,
                                points = points
                            )
                        }
                    }
                }

                evidence?.let {
                    roomFields(
                        snapshot = before,
                        evidence = it,
                        nowElapsedMs = SystemClock.elapsedRealtime(),
                        nowWallMs = System.currentTimeMillis()
                    )
                }
            }
        }
    )

    /**
     * Production read orchestration with injectable read-only sources.
     *
     * Tests supply deterministic evidence and times. Production uses the
     * real snapshot cache and Room adapter above.
     * A null saved result requests a retry; it never means no drive.
     * Source failures and cancellation propagate to the plugin.
     */
    internal suspend fun readFromSources(
        readSnapshot: () -> DriveLiveStats,
        nowElapsedMs: () -> Long,
        readSavedFields: suspend (DriveLiveStats) -> Map<String, Any?>?
    ): Map<String, Any?> {
        repeat(MAX_READ_ATTEMPTS) {
            val before = readSnapshot()
            val beforeReadAt = nowElapsedMs()

            if (isUsableLiveSnapshot(before, beforeReadAt)) {
                return liveFields(before, beforeReadAt)
            }

            val savedFields = readSavedFields(before)

            // Back on Main in production: prefer a usable publication.
            val after = readSnapshot()
            val afterReadAt = nowElapsedMs()

            if (isUsableLiveSnapshot(after, afterReadAt)) {
                return liveFields(after, afterReadAt)
            }

            if (
                savedFields != null &&
                before.sequence == after.sequence
            ) {
                return savedFields
            }
        }

        // Never replace a rapidly changing state with a guessed NONE.
        throw StateChangingException()
    }

    internal fun isUsableLiveSnapshot(
        stats: DriveLiveStats,
        nowElapsedMs: Long
    ): Boolean {
        if (!stats.serviceAlive || stats.sequence <= 0L) return false
        if (nowElapsedMs < stats.publishedAtElapsedMs) return false

        if (
            stats.snapshotAgeMs(nowElapsedMs) >
            MAX_LIVE_SNAPSHOT_AGE_MS
        ) {
            return false
        }

        val count = stats.unfinishedSessionCount ?: return false
        if (count < 0) return false

        if (
            !stats.distanceMeters.isFinite() ||
            stats.distanceMeters < 0.0 ||
            stats.pointCount < 0 ||
            stats.activeDurationMs < 0L ||
            stats.activeDurationMs > DriveRecoveryRules.MAX_DURATION_MS
        ) {
            return false
        }

        if (stats.durationExtrapolationCapped(nowElapsedMs)) {
            return false
        }

        if (stats.activeDurationRunning) {
            val anchor =
                stats.activeDurationMeasuredAtElapsedMs ?: return false

            if (anchor > nowElapsedMs) return false
            if (stats.state != DriveRunState.ACTIVE) return false
        }

        return when (stats.state) {
            DriveRunState.NONE ->
                stats.driveId == null &&
                    count == 0 &&
                    !stats.activeDurationRunning

            DriveRunState.ACTIVE ->
                hasBoundTiming(stats) &&
                    count == 1 &&
                    stats.activeDurationRunning

            DriveRunState.PAUSED ->
                hasBoundTiming(stats) &&
                    count == 1 &&
                    !stats.activeDurationRunning

            DriveRunState.RECOVERY_REQUIRED ->
                count > 0 &&
                    !stats.activeDurationRunning &&
                    (
                        stats.driveId == null ||
                            hasBoundTiming(stats)
                    )

            DriveRunState.STOPPING ->
                count > 0 &&
                    !stats.activeDurationRunning &&
                    (
                        stats.driveId == null ||
                            hasBoundTiming(stats)
                    )
        }
    }

    private fun hasBoundTiming(stats: DriveLiveStats): Boolean =
        !stats.driveId.isNullOrBlank() &&
            (stats.startedAtMs ?: 0L) > 0L &&
            stats.activeDurationMeasuredAtElapsedMs != null

    private fun liveFields(
        stats: DriveLiveStats,
        nowElapsedMs: Long
    ): Map<String, Any?> =
        stats.toJsFields(nowElapsedMs) + mapOf(
            "source" to "LIVE",
            "reconciliationRequired" to
                (stats.state == DriveRunState.RECOVERY_REQUIRED),
            "recoveryDecision" to null
        )

    internal fun roomFields(
        snapshot: DriveLiveStats,
        evidence: SavedEvidence,
        nowElapsedMs: Long,
        nowWallMs: Long
    ): Map<String, Any?> {
        val fields = DriveLiveStats(
            sequence = snapshot.sequence
        ).toJsFields(nowElapsedMs).toMutableMap()

        fields["source"] = "ROOM"

        // A Room read is not a service publication.
        fields["snapshotAgeMs"] = null
        fields["unfinishedSessionCount"] = evidence.sessionCount
        fields["activeDurationRunning"] = false
        fields["durationExtrapolationCapped"] = false
        fields["lastFixAgeMs"] = null
        fields["recoveryDecision"] = null

        if (evidence.sessionCount == 0) {
            fields["reconciliationRequired"] = false
            return fields
        }

        fields["state"] = DriveRunState.RECOVERY_REQUIRED.name
        fields["reconciliationRequired"] = true
        fields["errorCode"] = LiveErrorCodes.RECOVERY_REQUIRED

        if (evidence.sessionCount > 1) {
            // Do not choose an arbitrary drive or invent aggregate totals.
            fields["dayDurationMs"] = null
            fields["nightDurationMs"] = null
            fields["unverifiedDurationMs"] = null
            fields["activeDurationMs"] = null
            fields["distanceMeters"] = null
            fields["pointCount"] = null
            fields["errorMessage"] =
                "Multiple unfinished drives need reconciliation."
            return fields
        }

        val session = checkNotNull(evidence.session)
        val runtime = (evidence.runtimeRead as? DriveRuntimeRead.Valid)
            ?.state
            ?.takeIf {
                it.driveId == session.driveId &&
                    it.startedAtMs == session.startedAtMs
            }

        val tracker = DriveDistanceTracker()

        for (point in evidence.points) {
            check(point.driveId == session.driveId) {
                "Stored point belongs to a different drive."
            }

            check(
                tracker.addPoint(point) ==
                    DriveDistanceTracker.AddResult.APPLIED
            ) {
                "Stored points were not in the expected DAO order."
            }
        }

        check(tracker.distanceMeters.isFinite()) {
            "Stored distance could not be reconstructed."
        }

        val lastPointAtMs =
            evidence.points.lastOrNull()?.timestampMs

        val decision = DriveRecoveryRules.decide(
            nowMs = nowWallMs,
            startedAtMs = session.startedAtMs,
            sessionUpdatedAtMs = session.updatedAtMs,
            heartbeatAtMs = runtime?.lastHeartbeatAtMs,
            lastPointAtMs = lastPointAtMs,
            isPaused = runtime?.isPaused == true,
            runtimeIsValid = runtime != null
        )

        fields["driveId"] = session.driveId
        fields["startedAtMs"] = session.startedAtMs
        fields["distanceMeters"] = tracker.distanceMeters
        fields["pointCount"] = evidence.points.size
        fields["lastPointAtMs"] = lastPointAtMs
        fields["recoveryDecision"] = decision.name

        fields["activeDurationMs"] = if (
            runtime == null ||
            decision == RecoveryDecision.HOLD_CLOCK
        ) {
            null
        } else {
            savedDurationMs(runtime, nowWallMs)
        }

        val coordinate = evidence.points.firstOrNull {
            it.latitude.isFinite() && it.longitude.isFinite() &&
                it.latitude in -90.0..90.0 && it.longitude in -180.0..180.0
        }
        // Saved evidence stops at the pause/heartbeat, never at read time.
        fields.putAll(DriveLiveLighting.fields(
            durationMs = fields["activeDurationMs"] as? Long,
            driveId = session.driveId,
            startedAtMs = session.startedAtMs,
            throughMs = runtime?.let {
                minOf(nowWallMs, it.pausedAtMs ?: it.lastHeartbeatAtMs)
            },
            runtime = runtime,
            latitude = coordinate?.latitude,
            longitude = coordinate?.longitude,
            nowMs = nowWallMs
        ))

        fields["errorCode"] = if (
            decision == RecoveryDecision.HOLD_CLOCK
        ) {
            LiveErrorCodes.CLOCK_CHANGED
        } else {
            LiveErrorCodes.RECOVERY_REQUIRED
        }

        fields["errorMessage"] = when (decision) {
            RecoveryDecision.HOLD_CLOCK ->
                "Phone time changed. Saved drive needs attention."

            RecoveryDecision.HOLD_RUNTIME ->
                "Saved pause information is unavailable or invalid."

            RecoveryDecision.FINALIZE ->
                "Saved drive needs finalization."

            RecoveryDecision.KEEP_PAUSED ->
                "Saved drive is paused. Reconcile native state."

            RecoveryDecision.PAUSE_FOR_CONFIRMATION ->
                "Recording was interrupted. Reconcile native state."

            RecoveryDecision.RESUME ->
                "Saved drive may be recoverable. Reconcile native state."
        }

        return fields
    }

    /**
     * Conservative saved duration.
     *
     * An unpaused record ends at its saved heartbeat, not the read time.
     * This avoids counting an unknown interruption as active driving.
     */
    internal fun savedDurationMs(
        runtime: DriveRuntimeState,
        nowWallMs: Long
    ): Long {
        val through = minOf(
            runtime.pausedAtMs ?: runtime.lastHeartbeatAtMs,
            nowWallMs
        )

        val elapsed = (through - runtime.startedAtMs)
            .coerceAtLeast(0L)

        val pausedMs = runtime.completedPauses.sumOf { pause ->
            val start = maxOf(
                pause.startedAtMs,
                runtime.startedAtMs
            )
            val end = minOf(pause.endedAtMs, through)
            (end - start).coerceAtLeast(0L)
        }

        return (elapsed - pausedMs)
            .coerceIn(0L, DriveRecoveryRules.MAX_DURATION_MS)
    }
}