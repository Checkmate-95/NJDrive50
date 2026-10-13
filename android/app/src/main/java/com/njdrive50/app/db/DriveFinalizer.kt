package com.njdrive50.app.db

import android.content.Context
import com.njdrive50.app.DriveFinalizationTiming
import com.njdrive50.app.DriveRuntimeRead
import com.njdrive50.app.DriveRuntimeStore
import java.util.Date
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.math.roundToLong

object DriveFinalizer {
    private const val MAX_ALLOWED_GAP_MS = 60_000L
    private const val CLOCK_MATCH_TOLERANCE_MS = 1_000L
    private const val MIN_DURATION_MS = 60_000L
    private const val MIN_DISTANCE_METERS = 50.0
    private const val MIN_POINT_COUNT = 3

    suspend fun finalizeDrive(
        context: Context,
        dao: DriveDao,
        session: DriveSessionEntity,
        requestedEndedAtMs: Long? = null,
        measuredActiveDurationMs: Long? = null
    ): FinalizedDriveEntity = withContext(Dispatchers.IO) {
        val points = dao.getPointsForDrive(session.driveId)
        val now = System.currentTimeMillis()
        val read = DriveRuntimeStore(context).readSafely(session.driveId)
        val runtime = (read as? DriveRuntimeRead.Valid)?.state?.takeIf {
            it.driveId == session.driveId && it.startedAtMs == session.startedAtMs
        }
        val decision = DriveFinalizationTiming.calculate(
            driveId = session.driveId,
            startedAtMs = session.startedAtMs,
            nowMs = now,
            fallbackEndedAtMs = maxOf(
                session.updatedAtMs,
                points.lastOrNull { it.timestampMs <= now }?.timestampMs
                    ?: session.startedAtMs
            ),
            runtime = runtime,
            requestedEndedAtMs = requestedEndedAtMs,
            measuredActiveDurationMs = measuredActiveDurationMs
        )
        val duration = decision.durationMs
        val timing = decision.lightingTiming

        val tracker = DriveDistanceTracker()
        var pointsRejected = false
        for (point in points) {
            if (tracker.addPoint(point) != DriveDistanceTracker.AddResult.APPLIED) {
                // Preserve the stored evidence and allow Stop to finish.
                pointsRejected = true
            }
        }
        val distance = if (points.isEmpty()) null else
            tracker.distanceMeters.takeIf { it.isFinite() && it >= 0.0 }
        val coordinate = points.firstOrNull {
            it.latitude.isFinite() && it.longitude.isFinite() &&
                it.latitude in -90.0..90.0 && it.longitude in -180.0..180.0
        }
        var dayWallMs = 0L
        var nightWallMs = 0L
        var lightingUnknown = false
        var sparseGps = false
        var pointIndex = 0

        if (timing != null) {
            for (interval in timing.activeIntervals) {
                val intervalMs = interval.endedAtMs - interval.startedAtMs
                if (coordinate == null) {
                    lightingUnknown = true
                } else {
                    val split = try {
                        SolarEngine.computeDayNightSplit(
                            Date(interval.startedAtMs), Date(interval.endedAtMs)
                        ) { date ->
                            SolarEngine.getSolarWindowForDate(
                                coordinate.latitude, coordinate.longitude, date
                            )
                        }
                    } catch (_: Exception) { null }
                    val day = split?.let { it.dayHours * 3_600_000.0 } ?: 0.0
                    val night = split?.let { it.nightHours * 3_600_000.0 } ?: 0.0
                    if (
                        split != null && split.mode == "solar" && day.isFinite() && night.isFinite() &&
                        day >= 0.0 && night >= 0.0 && day + night > 0.0 &&
                        abs(day + night - intervalMs.toDouble()) <= CLOCK_MATCH_TOLERANCE_MS
                    ) {
                        val dayMs = (intervalMs.toDouble() * day / (day + night))
                            .roundToLong().coerceIn(0L, intervalMs)
                        dayWallMs += dayMs
                        nightWallMs += intervalMs - dayMs
                    } else {
                        lightingUnknown = true
                    }
                }

                // GPS gaps reduce verification quality; they never remove time.
                while (pointIndex < points.size &&
                    points[pointIndex].timestampMs < interval.startedAtMs
                ) pointIndex++
                var lastFix = interval.startedAtMs
                var hasFix = false
                while (pointIndex < points.size &&
                    points[pointIndex].timestampMs <= interval.endedAtMs
                ) {
                    val point = points[pointIndex++]
                    if (
                        point.latitude.isFinite() && point.longitude.isFinite() &&
                        point.latitude in -90.0..90.0 && point.longitude in -180.0..180.0
                    ) {
                        if (point.timestampMs - lastFix > MAX_ALLOWED_GAP_MS) sparseGps = true
                        lastFix = point.timestampMs
                        hasFix = true
                    }
                }
                if (!hasFix || interval.endedAtMs - lastFix > MAX_ALLOWED_GAP_MS) {
                    sparseGps = true
                }
            }
        }

        // Reconcile millisecond wall/monotonic rounding without inventing
        // day/night hours when the clocks materially disagree.
        val knownWallMs = dayWallMs + nightWallMs
        val knownDuration = if (timing != null && timing.durationMs > 0L) {
            (duration.toDouble() * knownWallMs / timing.durationMs)
                .roundToLong().coerceIn(0L, duration)
        } else 0L
        val dayMs = if (knownWallMs > 0L) {
            (knownDuration.toDouble() * dayWallMs / knownWallMs)
                .roundToLong().coerceIn(0L, knownDuration)
        } else 0L
        val nightMs = knownDuration - dayMs
        val verification = when {
            timing == null || duration == 0L || coordinate == null || distance == null -> "INCOMPLETE"
            duration < MIN_DURATION_MS || points.size < MIN_POINT_COUNT -> "ESTIMATED"
            distance < MIN_DISTANCE_METERS || sparseGps || lightingUnknown || pointsRejected -> "ESTIMATED"
            else -> "VERIFIED"
        }
        val driveType = when {
            dayMs > 0L && nightMs > 0L -> "MIXED"
            nightMs > 0L -> "NIGHT_ONLY"
            dayMs > 0L -> "DAY_ONLY"
            else -> "UNKNOWN"
        }
        FinalizedDriveEntity(
            driveId = session.driveId,
            startedAtMs = session.startedAtMs,
            endedAtMs = decision.endedAtMs,
            durationMs = duration,
            dayDurationMs = dayMs,
            nightDurationMs = nightMs,
            distanceMeters = distance,
            verificationStatus = verification,
            driveType = driveType,
            pointCount = points.size,
            finalizedAtMs = now,
            schemaVersion = 2
        )
    }
}
