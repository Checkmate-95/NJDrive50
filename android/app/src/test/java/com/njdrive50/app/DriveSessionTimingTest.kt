package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveSessionTimingTest {
    private val start = 1_000L
    private val minute = 60_000L
    private fun at(minutes: Long) = start + minutes * minute
    private fun state(
        pauses: List<DrivePauseInterval> = emptyList(),
        pausedAt: Long? = null,
        heartbeat: Long = at(120)
    ) = DriveRuntimeState(
        driveId = "drive", startedAtMs = start,
        lastHeartbeatAtMs = heartbeat,
        completedPauses = pauses, pausedAtMs = pausedAt
    )

    private fun timing(runtime: DriveRuntimeState?, end: Long = at(120)) =
        DriveSessionTiming.calculate("drive", start, end, runtime)

    @Test
    fun unpausedTimeUsesTheWholeSessionRatherThanGpsSegments() {
        val result = checkNotNull(timing(state()))
        assertEquals(120 * minute, result.durationMs)
        assertEquals(listOf(DriveActiveInterval(start, at(120))), result.activeIntervals)
    }

    @Test
    fun lunchAndBreakPausesAreExcludedWithSeparateActiveIntervals() {
        val result = checkNotNull(timing(state(listOf(
            DrivePauseInterval(at(20), at(30)),
            DrivePauseInterval(at(60), at(80))
        ))))
        assertEquals(90 * minute, result.durationMs)
        assertEquals(listOf(
            DriveActiveInterval(start, at(20)),
            DriveActiveInterval(at(30), at(60)),
            DriveActiveInterval(at(80), at(120))
        ), result.activeIntervals)
    }

    @Test
    fun stoppingDuringAnOpenPauseDoesNotCountTheWaitToStop() {
        val result = checkNotNull(timing(state(
            pauses = listOf(DrivePauseInterval(at(10), at(20))),
            pausedAt = at(45)
        )))
        assertEquals(35 * minute, result.durationMs)
        assertEquals(at(120), result.endedAtMs)
        assertEquals(at(45), result.activeIntervals.last().endedAtMs)
    }

    @Test
    fun initialSubscriptionSetupIsExcludedAsAnExplicitPause() {
        val result = checkNotNull(timing(state(
            pauses = listOf(DrivePauseInterval(start, at(2)))
        ), at(10)))
        assertEquals(8 * minute, result.durationMs)
        assertEquals(listOf(DriveActiveInterval(at(2), at(10))), result.activeIntervals)
    }

    @Test
    fun sessionLimitClipsTimeAndAPauseThatCrossesTheLimit() {
        val end = at(30 * 60L)
        val result = checkNotNull(timing(state(
            pauses = listOf(DrivePauseInterval(at(20 * 60L), at(26 * 60L))),
            heartbeat = end
        ), end))
        assertEquals(at(24 * 60L), result.endedAtMs)
        assertEquals(20 * 60 * minute, result.durationMs)
    }

    @Test
    fun missingMismatchedOrInvalidPauseMetadataDoesNotInventHours() {
        assertNull(timing(null))
        assertNull(timing(state().copy(driveId = "other")))
        assertNull(timing(state().copy(startedAtMs = start + 1)))
        assertNull(timing(state(listOf(
            DrivePauseInterval(at(10), at(30)),
            DrivePauseInterval(at(20), at(40))
        ))))
        assertNull(timing(state(listOf(DrivePauseInterval(at(30), at(20))))))
        assertNull(timing(state(pausedAt = at(121))))
        assertNull(timing(state(), start - 1))
    }

    @Test
    fun aSessionPausedAtCreationHasNoActiveTime() {
        val result = checkNotNull(timing(state(pausedAt = start)))
        assertEquals(0L, result.durationMs)
        assertTrue(result.activeIntervals.isEmpty())
    }

    @Test
    fun zeroLengthPausesDoNotSubtractTime() {
        val result = checkNotNull(timing(state(listOf(
            DrivePauseInterval(at(10), at(10))
        ))))
        assertEquals(120 * minute, result.durationMs)
    }

    @Test
    fun pauseMetadataThatCannotHaveHappenedReturnsNull() {
        // A pause that starts before the session began.
        assertNull(timing(state(listOf(DrivePauseInterval(start - 1, at(5))))))

        // A pause that ends after the last saved heartbeat.
        assertNull(
            timing(
                state(
                    listOf(DrivePauseInterval(at(10), at(20))),
                    heartbeat = at(15)
                )
            )
        )

        // An open pause that began before the last completed pause ended.
        assertNull(
            timing(
                state(
                    listOf(DrivePauseInterval(at(10), at(30))),
                    pausedAt = at(20)
                )
            )
        )

        // A last heartbeat from before the session began.
        assertNull(timing(state(heartbeat = start - 1)))

        // A blank drive id, and a start time that is not positive.
        assertNull(DriveSessionTiming.calculate("", start, at(120), state()))
        assertNull(
            DriveSessionTiming.calculate(
                "drive", 0L, at(120), state().copy(startedAtMs = 0L)
            )
        )
    }

    @Test
    fun everyPauseAndEndCombinationKeepsIntervalsOrderedAndDurationExact() {
        val unit = 1_000L

        for (pauseStartUnits in 0L..8L) {
            for (pauseLengthUnits in 0L..8L) {
                for (endUnits in 1L..20L) {
                    val pauseStart = start + pauseStartUnits * unit
                    val pauseEnd = pauseStart + pauseLengthUnits * unit
                    val end = start + endUnits * unit
                    val heartbeat = maxOf(end, pauseEnd)

                    val result = checkNotNull(
                        timing(
                            state(
                                listOf(DrivePauseInterval(pauseStart, pauseEnd)),
                                heartbeat = heartbeat
                            ),
                            end
                        )
                    )

                    val pausedInside = maxOf(
                        0L,
                        minOf(pauseEnd, end) - minOf(pauseStart, end)
                    )

                    assertEquals((end - start) - pausedInside, result.durationMs)

                    var previousEnd = start
                    for (interval in result.activeIntervals) {
                        assertTrue(interval.startedAtMs >= previousEnd)
                        assertTrue(interval.endedAtMs >= interval.startedAtMs)
                        assertTrue(interval.endedAtMs <= end)
                        previousEnd = interval.endedAtMs
                    }

                    assertEquals(
                        result.durationMs,
                        result.activeIntervals.sumOf {
                            it.endedAtMs - it.startedAtMs
                        }
                    )
                }
            }
        }
    }
}
