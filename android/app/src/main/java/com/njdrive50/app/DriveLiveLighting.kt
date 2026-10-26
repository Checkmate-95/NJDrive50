package com.njdrive50.app

import com.njdrive50.app.db.SolarEngine
import java.util.Date
import kotlin.math.abs
import kotlin.math.roundToLong

/** Read-only lighting projection. Does not write, record, or finalize a drive. */
internal object DriveLiveLighting {
    fun fields(
        durationMs: Long?,
        driveId: String?,
        startedAtMs: Long?,
        throughMs: Long?,
        runtime: DriveRuntimeState?,
        latitude: Double?,
        longitude: Double?,
        nowMs: Long? = throughMs
    ): Map<String, Any?> {
        if (durationMs == null) return result(null, null, null)
        val duration = durationMs.coerceIn(0L, DriveRecoveryRules.MAX_DURATION_MS)
        if (duration == 0L) return result(0L, 0L, 0L)
        // Unknown classification is not evidence of zero day/night driving.
        if (driveId == null || startedAtMs == null || throughMs == null || nowMs == null || runtime == null ||
            runtime.driveId != driveId ||
            latitude == null || longitude == null || !latitude.isFinite() ||
            !longitude.isFinite() || latitude !in -90.0..90.0 ||
            longitude !in -180.0..180.0 || throughMs < startedAtMs) {
            return result(null, null, null)
        }
        val timing = DriveFinalizationTiming.calculate(
            driveId = driveId,
            startedAtMs = startedAtMs,
            nowMs = nowMs,
            fallbackEndedAtMs = throughMs,
            runtime = runtime,
            requestedEndedAtMs = throughMs,
            measuredActiveDurationMs = duration
        ).lightingTiming ?: return result(null, null, null)

        var dayWallMs = 0L
        var nightWallMs = 0L
        for (interval in timing.activeIntervals) {
            val intervalMs = interval.endedAtMs - interval.startedAtMs
            val split = try {
                SolarEngine.computeDayNightSplit(
                    Date(interval.startedAtMs), Date(interval.endedAtMs)
                ) { date ->
                    SolarEngine.getSolarWindowForDate(latitude, longitude, date)
                }
            } catch (_: Exception) { null }
            val day = split?.let { it.dayHours * 3_600_000.0 } ?: 0.0
            val night = split?.let { it.nightHours * 3_600_000.0 } ?: 0.0
            if (split != null && split.mode == "solar" &&
                day.isFinite() && night.isFinite() && day >= 0.0 && night >= 0.0 &&
                day + night > 0.0 && abs(day + night - intervalMs.toDouble()) <= 1_000L) {
                val dayMs = (intervalMs.toDouble() * day / (day + night))
                    .roundToLong().coerceIn(0L, intervalMs)
                dayWallMs += dayMs
                nightWallMs += intervalMs - dayMs
            }
        }
        // Same wall/monotonic reconciliation as DriveFinalizer. Failed solar
        // intervals remain unclassified; never force them into day or night.
        val knownWallMs = dayWallMs + nightWallMs
        val knownDuration = if (timing.durationMs > 0L) {
            (duration.toDouble() * knownWallMs / timing.durationMs)
                .roundToLong().coerceIn(0L, duration)
        } else 0L
        val dayMs = if (knownWallMs > 0L) {
            (knownDuration.toDouble() * dayWallMs / knownWallMs)
                .roundToLong().coerceIn(0L, knownDuration)
        } else 0L
        return result(dayMs, knownDuration - dayMs, duration - knownDuration)
    }

    private fun result(day: Long?, night: Long?, unverified: Long?): Map<String, Any?> =
        mapOf(
            "dayDurationMs" to day,
            "nightDurationMs" to night,
            "unverifiedDurationMs" to unverified
        )
}
