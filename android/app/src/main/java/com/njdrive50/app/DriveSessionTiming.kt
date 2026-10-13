package com.njdrive50.app

internal data class DriveActiveInterval(
    val startedAtMs: Long,
    val endedAtMs: Long
)

internal data class DriveSessionTimingResult(
    val endedAtMs: Long,
    val durationMs: Long,
    val activeIntervals: List<DriveActiveInterval>
)

/** Durable session timing. GPS gaps are deliberately not inputs. */
internal object DriveSessionTiming {
    fun calculate(
        driveId: String,
        startedAtMs: Long,
        endedAtMs: Long,
        runtime: DriveRuntimeState?
    ): DriveSessionTimingResult? {
        if (
            runtime == null || driveId.isBlank() || startedAtMs <= 0L ||
            endedAtMs < startedAtMs || runtime.driveId != driveId ||
            runtime.startedAtMs != startedAtMs ||
            runtime.lastHeartbeatAtMs < startedAtMs
        ) return null

        var previousEnd = startedAtMs
        for (pause in runtime.completedPauses) {
            if (
                pause.startedAtMs < previousEnd ||
                pause.endedAtMs < pause.startedAtMs ||
                pause.endedAtMs > runtime.lastHeartbeatAtMs
            ) return null
            previousEnd = pause.endedAtMs
        }
        val pausedAt = runtime.pausedAtMs
        if (
            pausedAt != null &&
            (pausedAt < previousEnd || pausedAt > runtime.lastHeartbeatAtMs)
        ) return null

        val end = startedAtMs + (endedAtMs - startedAtMs)
            .coerceAtMost(DriveRecoveryRules.MAX_DURATION_MS)
        val through = minOf(end, pausedAt ?: end)
        val active = mutableListOf<DriveActiveInterval>()
        var cursor = startedAtMs
        for (pause in runtime.completedPauses) {
            if (pause.startedAtMs >= through) break
            val pauseStart = minOf(pause.startedAtMs, through)
            if (pauseStart > cursor) {
                active.add(DriveActiveInterval(cursor, pauseStart))
            }
            cursor = maxOf(cursor, minOf(pause.endedAtMs, through))
        }
        if (cursor < through) active.add(DriveActiveInterval(cursor, through))
        return DriveSessionTimingResult(
            endedAtMs = end,
            durationMs = active.sumOf { it.endedAtMs - it.startedAtMs },
            activeIntervals = active
        )
    }
}
