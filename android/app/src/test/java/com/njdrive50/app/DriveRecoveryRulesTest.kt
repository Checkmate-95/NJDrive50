package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveRecoveryRulesTest {

    private val now = 1_790_000_000_000L
    private val minute = 60_000L
    private val hour = 60 * minute
    private val day = DriveRecoveryRules.MAX_DURATION_MS
    private val resumeWindow = DriveRecoveryRules.AUTO_RESUME_WINDOW_MS
    private val stale = DriveRecoveryRules.STALE_THRESHOLD_MS

    private fun decide(
        started: Long = now - 10 * minute,
        updated: Long = started,
        heartbeat: Long? = now - 10_000L,
        lastPoint: Long? = now - 1_000L,
        paused: Boolean = false,
        valid: Boolean = true,
        at: Long = now
    ): RecoveryDecision = DriveRecoveryRules.decide(
        nowMs = at,
        startedAtMs = started,
        sessionUpdatedAtMs = updated,
        heartbeatAtMs = heartbeat,
        lastPointAtMs = lastPoint,
        isPaused = paused,
        runtimeIsValid = valid
    )

    @Test
    fun recentActivityResumes() {
        assertEquals(RecoveryDecision.RESUME, decide())
    }

    @Test
    fun resumeWindowBoundaryIsExclusive() {
        val started = now - 3 * hour

        assertEquals(
            RecoveryDecision.RESUME,
            decide(started = started, heartbeat = null, lastPoint = now - resumeWindow)
        )
        assertEquals(
            RecoveryDecision.PAUSE_FOR_CONFIRMATION,
            decide(started = started, heartbeat = null, lastPoint = now - resumeWindow - 1)
        )
    }

    @Test
    fun staleBoundaryIsExclusive() {
        val started = now - 5 * hour

        assertEquals(
            RecoveryDecision.PAUSE_FOR_CONFIRMATION,
            decide(started = started, heartbeat = null, lastPoint = now - stale)
        )
        assertEquals(
            RecoveryDecision.FINALIZE,
            decide(started = started, heartbeat = null, lastPoint = now - stale - 1)
        )
    }

    @Test
    fun deliberatePauseDoesNotGoStale() {
        assertEquals(
            RecoveryDecision.KEEP_PAUSED,
            decide(
                started = now - 5 * hour,
                heartbeat = now - 4 * hour,
                lastPoint = now - 4 * hour,
                paused = true
            )
        )
    }

    @Test
    fun pauseFlagIsIgnoredWhenRuntimeIsInvalid() {
        val started = now - 5 * hour

        assertEquals(
            RecoveryDecision.FINALIZE,
            decide(started = started, heartbeat = null, lastPoint = now - 4 * hour, paused = true, valid = false)
        )
        assertEquals(
            RecoveryDecision.HOLD_RUNTIME,
            decide(started = started, heartbeat = null, lastPoint = now - hour, paused = true, valid = false)
        )
    }

    @Test
    fun twentyFourHourLimitOverridesEverythingElse() {
        assertEquals(RecoveryDecision.FINALIZE, decide(started = now - day))
        assertEquals(RecoveryDecision.RESUME, decide(started = now - day + 1))
        assertEquals(RecoveryDecision.KEEP_PAUSED, decide(started = now - day + 1, paused = true))
        assertEquals(RecoveryDecision.FINALIZE, decide(started = now - day - 1, paused = true))
    }

    @Test
    fun futureSessionClockNeedsAttention() {
        assertEquals(RecoveryDecision.HOLD_CLOCK, decide(started = now + 6_000L))
        assertEquals(RecoveryDecision.RESUME, decide(started = now + 5_000L))
    }

    @Test
    fun futureTrustedHeartbeatNeedsAttentionButUntrustedOneIsIgnored() {
        assertEquals(RecoveryDecision.HOLD_CLOCK, decide(heartbeat = now + 6_000L))
        assertEquals(RecoveryDecision.RESUME, decide(heartbeat = now + 5_000L))
        assertEquals(RecoveryDecision.HOLD_RUNTIME, decide(heartbeat = now + 6_000L, valid = false))
    }

    @Test
    fun futureGpsPointIsNotEvidenceOfActivity() {
        assertEquals(
            RecoveryDecision.PAUSE_FOR_CONFIRMATION,
            decide(started = now - 30 * minute, heartbeat = null, lastPoint = now + hour)
        )
    }

    @Test
    fun nonPositiveTimestampsAreIgnored() {
        assertEquals(
            RecoveryDecision.FINALIZE,
            decide(started = now - 3 * hour, updated = 0L, heartbeat = null, lastPoint = -1L)
        )
    }

    @Test
    fun invalidClocksNeedAttention() {
        assertEquals(RecoveryDecision.HOLD_CLOCK, decide(at = 0L))
        assertEquals(RecoveryDecision.HOLD_CLOCK, decide(started = 0L))
    }

    @Test
    fun heartbeatIsOnlyTrustedWhenRuntimeIsValid() {
        val started = now - 3 * hour

        assertEquals(
            RecoveryDecision.RESUME,
            decide(started = started, heartbeat = now - 1_000L, lastPoint = null, valid = true)
        )
        assertEquals(
            RecoveryDecision.FINALIZE,
            decide(started = started, heartbeat = now - 1_000L, lastPoint = null, valid = false)
        )
    }

    @Test
    fun invalidRuntimeWithRecentActivityIsHeldNotGuessed() {
        assertEquals(RecoveryDecision.HOLD_RUNTIME, decide(valid = false))
    }

    @Test
    fun longerInactivityNeverMovesBackToAnEarlierDecision() {
        fun rank(decision: RecoveryDecision): Int = when (decision) {
            RecoveryDecision.RESUME -> 0
            RecoveryDecision.PAUSE_FOR_CONFIRMATION -> 1
            RecoveryDecision.FINALIZE -> 2
            else -> error("Unexpected decision $decision")
        }

        val started = now - 4 * hour
        var previous = 0
        var inactive = 0L

        while (inactive <= 3 * hour) {
            val current = rank(decide(started = started, heartbeat = null, lastPoint = now - inactive))
            assertTrue("Decision regressed at $inactive ms", current >= previous)
            previous = current
            inactive += 7_000L
        }
    }
}