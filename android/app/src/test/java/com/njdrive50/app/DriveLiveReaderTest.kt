package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveLiveReaderTest {

    private val active = DriveLiveStats(
        sequence = 1L,
        publishedAtElapsedMs = 1_000L,
        driveId = "drive-1",
        state = DriveRunState.ACTIVE,
        serviceAlive = true,
        startedAtMs = 100_000L,
        unfinishedSessionCount = 1,
        activeDurationMs = 10_000L,
        activeDurationRunning = true,
        activeDurationMeasuredAtElapsedMs = 1_000L,
        distanceMeters = 25.0,
        pointCount = 3
    )

    private val runtime = DriveRuntimeState(
        driveId = "drive-1",
        startedAtMs = 1_000L,
        lastHeartbeatAtMs = 9_000L
    )

    private fun usable(stats: DriveLiveStats): Boolean =
        DriveLiveReader.isUsableLiveSnapshot(stats, 2_000L)

    @Test
    fun freshActiveSnapshotDoesNotRequireGpsArrivalEvidence() {
        assertTrue(usable(active))

        assertTrue(
            usable(
                active.copy(
                    lastFixArrivalElapsedMs = null,
                    lastPointAtMs = null,
                    pointCount = 0,
                    distanceMeters = 0.0
                )
            )
        )
    }

    @Test
    fun snapshotAgeBoundaryIsInclusive() {
        assertTrue(
            DriveLiveReader.isUsableLiveSnapshot(active, 6_000L)
        )

        assertFalse(
            DriveLiveReader.isUsableLiveSnapshot(active, 6_001L)
        )
    }

    @Test
    fun absentStoppedOrFuturePublicationIsNotUsable() {
        assertFalse(usable(DriveLiveStats()))
        assertFalse(usable(active.copy(serviceAlive = false)))
        assertFalse(usable(active.copy(sequence = 0L)))

        assertFalse(
            usable(
                active.copy(publishedAtElapsedMs = 2_001L)
            )
        )
    }

    @Test
    fun unknownOrInvalidSessionCountRequiresReconciliation() {
        assertFalse(
            usable(active.copy(unfinishedSessionCount = null))
        )

        assertFalse(
            usable(active.copy(unfinishedSessionCount = -1))
        )

        assertFalse(
            usable(active.copy(unfinishedSessionCount = 0))
        )

        assertFalse(
            usable(active.copy(unfinishedSessionCount = 2))
        )
    }

    @Test
    fun activeSnapshotRequiresDriveTimingAndRunningClock() {
        assertFalse(usable(active.copy(driveId = null)))
        assertFalse(usable(active.copy(driveId = " ")))
        assertFalse(usable(active.copy(startedAtMs = null)))
        assertFalse(usable(active.copy(startedAtMs = 0L)))

        assertFalse(
            usable(active.copy(activeDurationRunning = false))
        )

        assertFalse(
            usable(
                active.copy(
                    activeDurationMeasuredAtElapsedMs = null
                )
            )
        )

        assertFalse(
            usable(
                active.copy(
                    activeDurationMeasuredAtElapsedMs = 2_001L
                )
            )
        )
    }

    @Test
    fun pausedSnapshotMustHaveStoppedClock() {
        val paused = active.copy(
            state = DriveRunState.PAUSED,
            activeDurationRunning = false
        )

        assertTrue(usable(paused))

        assertFalse(
            usable(paused.copy(activeDurationRunning = true))
        )

        assertFalse(
            usable(
                paused.copy(
                    activeDurationMeasuredAtElapsedMs = null
                )
            )
        )
    }

    @Test
    fun stoppingAndMultipleHeldSessionsHaveStoppedClocks() {
        val stopping = active.copy(
            state = DriveRunState.STOPPING,
            activeDurationRunning = false
        )

        assertTrue(usable(stopping))

        assertFalse(
            usable(stopping.copy(activeDurationRunning = true))
        )

        val multiple = DriveLiveStats(
            sequence = 2L,
            publishedAtElapsedMs = 1_000L,
            state = DriveRunState.RECOVERY_REQUIRED,
            serviceAlive = true,
            unfinishedSessionCount = 2
        )

        assertTrue(usable(multiple))

        assertFalse(
            usable(multiple.copy(unfinishedSessionCount = 0))
        )
    }

    @Test
    fun invalidTotalsCannotBeReturnedAsUsableLiveProgress() {
        for (
            distance in listOf(
                -1.0,
                Double.NaN,
                Double.POSITIVE_INFINITY
            )
        ) {
            assertFalse(
                usable(active.copy(distanceMeters = distance))
            )
        }

        assertFalse(usable(active.copy(pointCount = -1)))

        assertFalse(
            usable(active.copy(activeDurationMs = -1L))
        )

        assertFalse(
            usable(
                active.copy(
                    activeDurationMs =
                        DriveRecoveryRules.MAX_DURATION_MS + 1L
                )
            )
        )
    }

    @Test
    fun noneNeedsAnObservedZeroCountAndNoBoundDrive() {
        val none = DriveLiveStats(
            sequence = 3L,
            publishedAtElapsedMs = 1_000L,
            serviceAlive = true,
            unfinishedSessionCount = 0
        )

        assertTrue(usable(none))

        assertFalse(
            usable(none.copy(unfinishedSessionCount = null))
        )

        assertFalse(
            usable(none.copy(unfinishedSessionCount = 1))
        )

        assertFalse(
            usable(none.copy(driveId = "drive-1"))
        )

        assertFalse(
            usable(none.copy(activeDurationRunning = true))
        )
    }

    @Test
    fun savedActiveDurationStopsAtHeartbeatInsteadOfReadTime() {
        assertEquals(
            8_000L,
            DriveLiveReader.savedDurationMs(
                runtime,
                20_000L
            )
        )

        assertEquals(
            8_000L,
            DriveLiveReader.savedDurationMs(
                runtime,
                50_000L
            )
        )
    }

    @Test
    fun savedDurationSubtractsCompletedAndCurrentPauses() {
        val completedPause = runtime.copy(
            completedPauses = listOf(
                DrivePauseInterval(
                    startedAtMs = 3_000L,
                    endedAtMs = 5_000L
                )
            )
        )

        assertEquals(
            6_000L,
            DriveLiveReader.savedDurationMs(
                completedPause,
                20_000L
            )
        )

        assertEquals(
            4_000L,
            DriveLiveReader.savedDurationMs(
                completedPause.copy(pausedAtMs = 7_000L),
                20_000L
            )
        )

        // The read time clips the completed pause at 4,000 ms.
        assertEquals(
            2_000L,
            DriveLiveReader.savedDurationMs(
                completedPause,
                4_000L
            )
        )
    }

    @Test
    fun savedDurationClampsAtZeroAndSessionMaximum() {
        assertEquals(
            0L,
            DriveLiveReader.savedDurationMs(
                runtime,
                500L
            )
        )

        val maximum = DriveRecoveryRules.MAX_DURATION_MS

        val longRuntime = runtime.copy(
            lastHeartbeatAtMs =
                runtime.startedAtMs + maximum + 1L
        )

        assertEquals(
            maximum,
            DriveLiveReader.savedDurationMs(
                longRuntime,
                runtime.startedAtMs + maximum + 2L
            )
        )
    }
}