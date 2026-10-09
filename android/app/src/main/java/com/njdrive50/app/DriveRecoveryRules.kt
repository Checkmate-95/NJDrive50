package com.njdrive50.app

internal enum class RecoveryDecision {
    FINALIZE,
    KEEP_PAUSED,
    RESUME,
    PAUSE_FOR_CONFIRMATION,
    HOLD_CLOCK,
    HOLD_RUNTIME
}

internal object DriveRecoveryRules {

    const val MAX_DURATION_MS = 24 * 60 * 60 * 1000L
    const val STALE_THRESHOLD_MS = 2 * 60 * 60 * 1000L
    const val AUTO_RESUME_WINDOW_MS = 5 * 60 * 1000L
    const val FUTURE_TOLERANCE_MS = 5_000L

    fun decide(
        nowMs: Long,
        startedAtMs: Long,
        sessionUpdatedAtMs: Long,
        heartbeatAtMs: Long?,
        lastPointAtMs: Long?,
        isPaused: Boolean,
        runtimeIsValid: Boolean
    ): RecoveryDecision {

        if (nowMs <= 0L || startedAtMs <= 0L) {
            return RecoveryDecision.HOLD_CLOCK
        }

        // Future GPS points are ignored below. A future session start
        // or trusted heartbeat means the session clock needs attention.
        if (
            startedAtMs > nowMs &&
            startedAtMs - nowMs > FUTURE_TOLERANCE_MS
        ) {
            return RecoveryDecision.HOLD_CLOCK
        }

        if (
            runtimeIsValid &&
            heartbeatAtMs != null &&
            heartbeatAtMs > nowMs &&
            heartbeatAtMs - nowMs > FUTURE_TOLERANCE_MS
        ) {
            return RecoveryDecision.HOLD_CLOCK
        }

        if (nowMs - startedAtMs >= MAX_DURATION_MS) {
            return RecoveryDecision.FINALIZE
        }

        // A deliberate pause does not expire at the inactivity threshold.
        if (runtimeIsValid && isPaused) {
            return RecoveryDecision.KEEP_PAUSED
        }

        val latestActivityMs = listOfNotNull(
            startedAtMs,
            sessionUpdatedAtMs,
            heartbeatAtMs.takeIf { runtimeIsValid },
            lastPointAtMs
        ).filter { timestamp ->
            timestamp > 0L &&
                (
                    timestamp <= nowMs ||
                        timestamp - nowMs <= FUTURE_TOLERANCE_MS
                )
        }.maxOrNull() ?: startedAtMs

        val inactiveMs = (nowMs - latestActivityMs).coerceAtLeast(0L)

        if (inactiveMs > STALE_THRESHOLD_MS) {
            return RecoveryDecision.FINALIZE
        }

        // Do not guess whether an unreadable runtime record was paused.
        if (!runtimeIsValid) {
            return RecoveryDecision.HOLD_RUNTIME
        }

        return if (inactiveMs > AUTO_RESUME_WINDOW_MS) {
            RecoveryDecision.PAUSE_FOR_CONFIRMATION
        } else {
            RecoveryDecision.RESUME
        }
    }
}