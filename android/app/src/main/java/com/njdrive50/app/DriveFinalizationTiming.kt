package com.njdrive50.app

import kotlin.math.abs

internal data class DriveFinalizationTimingResult(
    val endedAtMs: Long,
    val durationMs: Long,
    val lightingTiming: DriveSessionTimingResult?
)

/** End-time policy, independent of Android, Room and solar calculations. */
internal object DriveFinalizationTiming {
    fun calculate(
        driveId: String,
        startedAtMs: Long,
        nowMs: Long,
        fallbackEndedAtMs: Long,
        runtime: DriveRuntimeState?,
        requestedEndedAtMs: Long? = null,
        measuredActiveDurationMs: Long? = null
    ): DriveFinalizationTimingResult {
        val matched = runtime?.takeIf {
            it.driveId == driveId && it.startedAtMs == startedAtMs
        }
        val end = maxOf(startedAtMs, requestedEndedAtMs ?: when {
            matched?.isPaused == true -> nowMs
            matched != null -> minOf(nowMs, matched.lastHeartbeatAtMs)
            else -> minOf(nowMs, fallbackEndedAtMs)
        })
        val clockUsable = matched != null && (
            matched.lastHeartbeatAtMs <= nowMs ||
                matched.lastHeartbeatAtMs - nowMs <= DriveRecoveryRules.FUTURE_TOLERANCE_MS
            )
        val timing = if (clockUsable) {
            DriveSessionTiming.calculate(driveId, startedAtMs, end, matched)
        } else null
        val boundedEnd = startedAtMs + (end - startedAtMs)
            .coerceIn(0L, DriveRecoveryRules.MAX_DURATION_MS)
        val duration = measuredActiveDurationMs
            ?.coerceIn(0L, DriveRecoveryRules.MAX_DURATION_MS)
            ?: timing?.durationMs ?: 0L
        val toleranceMs = maxOf(2_000L, duration / 2_000L)
        val lightingTiming = timing?.takeIf {
            abs(it.durationMs - duration) <= toleranceMs
        }
        return DriveFinalizationTimingResult(
            endedAtMs = timing?.endedAtMs ?: boundedEnd,
            durationMs = duration,
            lightingTiming = lightingTiming
        )
    }
}
