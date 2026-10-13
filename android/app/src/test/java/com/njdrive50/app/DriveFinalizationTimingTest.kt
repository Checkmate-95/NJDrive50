package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class DriveFinalizationTimingTest {
    private val start = 1_000L
    private val minute = 60_000L
    private fun at(minutes: Long) = start + minutes * minute
    private fun state() = DriveRuntimeState(
        driveId = "drive", startedAtMs = start,
        lastHeartbeatAtMs = at(60)
    )
    private fun calculate(
        runtime: DriveRuntimeState? = state(),
        now: Long = at(18 * 60),
        stop: Long? = null,
        measured: Long? = null
    ) = DriveFinalizationTiming.calculate(
        "drive", start, now, at(30), runtime, stop, measured
    )

    @Test
    fun unpausedOrphanExcludesSeventeenHoursAfterItsHeartbeat() {
        val result = calculate()
        assertEquals(at(60), result.endedAtMs)
        assertEquals(60 * minute, result.durationMs)
        assertNotNull(result.lightingTiming)
    }

    @Test
    fun stoppingAPausedOrphanDoesNotCountItsWait() {
        val result = calculate(state().copy(
            pausedAtMs = at(40), lastHeartbeatAtMs = at(17 * 60)
        ))
        assertEquals(at(18 * 60), result.endedAtMs)
        assertEquals(40 * minute, result.durationMs)
        assertEquals(at(40), result.lightingTiming!!.activeIntervals.last().endedAtMs)
    }

    @Test
    fun explicitStopUsesFrozenNativeDurationAndAllowsSmallClockDrift() {
        val result = calculate(now = at(65), stop = at(65), measured = 65 * minute + 1_500L)
        assertEquals(at(65), result.endedAtMs)
        assertEquals(65 * minute + 1_500L, result.durationMs)
        assertNotNull(result.lightingTiming)
    }

    @Test
    fun missingMismatchedAndInvalidMetadataCannotInventDuration() {
        val invalid = listOf(
            null,
            state().copy(driveId = "other"),
            state().copy(startedAtMs = start + 1L),
            state().copy(lastHeartbeatAtMs = at(19 * 60)),
            state().copy(completedPauses = listOf(DrivePauseInterval(at(20), at(70))))
        )
        for (runtime in invalid) {
            val result = calculate(runtime)
            assertEquals(0L, result.durationMs)
            assertNull(result.lightingTiming)
        }
    }

    @Test
    fun materialClockDisagreementPreservesKnownTimerButWithholdsLighting() {
        val result = calculate(now = at(65), stop = at(65), measured = 60 * minute)
        assertEquals(60 * minute, result.durationMs)
        assertNull(result.lightingTiming)
    }

    @Test
    fun interruptedResumeExcludesTheGapAndRetainsEarlierPauses() {
        val runtime = state().copy(
            completedPauses = listOf(
                DrivePauseInterval(at(10), at(20)),
                DrivePauseInterval(at(60), at(120))
            ),
            lastHeartbeatAtMs = at(150)
        )
        val result = calculate(runtime, now = at(150), stop = at(150), measured = 80 * minute)
        assertEquals(80 * minute, result.durationMs)
        assertEquals(80 * minute, result.lightingTiming!!.durationMs)
    }

    @Test
    fun sessionLimitClipsAnOrphanAndItsCrossingPause() {
        val runtime = state().copy(
            lastHeartbeatAtMs = at(30 * 60),
            completedPauses = listOf(DrivePauseInterval(at(20 * 60), at(26 * 60)))
        )
        val result = calculate(runtime, now = at(31 * 60))
        assertEquals(at(24 * 60), result.endedAtMs)
        assertEquals(20 * 60 * minute, result.durationMs)
    }
}
