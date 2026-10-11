package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveLiveStateTest {

    private val running = DriveLiveStats(
        state = DriveRunState.ACTIVE,
        activeDurationMs = 10_000L,
        activeDurationRunning = true,
        activeDurationMeasuredAtElapsedMs = 1_000L
    )

    @Test
    fun runningDurationExtrapolatesFromTheAnchor() {
        assertEquals(10_000L, running.activeDurationAt(1_000L))
        assertEquals(15_000L, running.activeDurationAt(6_000L))
    }

    @Test
    fun stoppedClockOrMissingAnchorDoesNotExtrapolate() {
        assertEquals(
            10_000L,
            running.copy(
                activeDurationRunning = false
            ).activeDurationAt(900_000L)
        )
        assertEquals(
            10_000L,
            running.copy(
                activeDurationMeasuredAtElapsedMs = null
            ).activeDurationAt(900_000L)
        )
    }

    @Test
    fun extrapolationCapRequestsRefreshWithoutChangingRunState() {
        val fields = running.toJsFields(
            nowElapsedMs = 100_000L,
            maxExtrapolationMs = 60_000L
        )

        assertEquals(70_000L, fields["activeDurationMs"])
        assertEquals(true, fields["durationExtrapolationCapped"])
        assertEquals(true, fields["activeDurationRunning"])
        assertEquals("ACTIVE", fields["state"])
    }

    @Test
    fun capFlagChangesAtTheBoundary() {
        assertFalse(
            running.durationExtrapolationCapped(60_999L, 60_000L)
        )
        assertTrue(
            running.durationExtrapolationCapped(61_000L, 60_000L)
        )
        assertFalse(
            running.copy(
                activeDurationRunning = false
            ).durationExtrapolationCapped(100_000L, 60_000L)
        )
        assertFalse(
            running.copy(
                activeDurationMeasuredAtElapsedMs = null
            ).durationExtrapolationCapped(100_000L, 60_000L)
        )
    }

    @Test
    fun anchorAfterReadTimeDoesNotShrinkDuration() {
        assertEquals(10_000L, running.activeDurationAt(0L))
        assertFalse(running.durationExtrapolationCapped(0L))
    }

    @Test
    fun durationCannotExceedTheSessionMaximumOrOverflow() {
        val maximum = DriveRecoveryRules.MAX_DURATION_MS
        val nearMaximum = running.copy(
            activeDurationMs = maximum - 500L
        )

        assertEquals(maximum, nearMaximum.activeDurationAt(2_000L))
        assertEquals(
            maximum,
            running.copy(
                activeDurationMs = Long.MAX_VALUE
            ).activeDurationAt(2_000L)
        )
        assertEquals(
            0L,
            running.copy(
                activeDurationMs = -1L,
                activeDurationRunning = false
            ).activeDurationAt(2_000L)
        )
    }

    @Test(expected = IllegalArgumentException::class)
    fun negativeExtrapolationLimitIsRejected() {
        running.activeDurationAt(2_000L, -1L)
    }

    @Test
    fun snapshotAndFixAgesClampAtZero() {
        val stats = DriveLiveStats(
            publishedAtElapsedMs = 5_000L,
            lastFixArrivalElapsedMs = 5_000L
        )

        assertEquals(0L, stats.snapshotAgeMs(4_000L))
        assertEquals(3_000L, stats.snapshotAgeMs(8_000L))
        assertEquals(0L, stats.toJsFields(4_000L)["lastFixAgeMs"])
    }

    @Test
    fun publishStampsGivenTimeAndIncreasesSequence() {
        DriveLiveState.publish(
            DriveLiveStats(
                driveId = "a",
                state = DriveRunState.ACTIVE
            ),
            nowElapsedMs = 111L
        )
        val first = DriveLiveState.read()

        DriveLiveState.publish(
            DriveLiveStats(
                driveId = "a",
                state = DriveRunState.PAUSED
            ),
            nowElapsedMs = 222L
        )
        val second = DriveLiveState.read()

        assertTrue(second.sequence > first.sequence)
        assertEquals(111L, first.publishedAtElapsedMs)
        assertEquals(222L, second.publishedAtElapsedMs)
        assertEquals(DriveRunState.PAUSED, second.state)
    }

    @Test
    fun clearResetsDriveEvidenceAndLeavesCountUnknown() {
        DriveLiveState.publish(
            running.copy(
                driveId = "a",
                ownerUserId = "u",
                serviceAlive = true,
                unfinishedSessionCount = 1,
                pointCount = 5,
                lastFixArrivalElapsedMs = 9L,
                errorCode = LiveErrorCodes.OTHER,
                lastError = "Needs attention."
            ),
            nowElapsedMs = 10L
        )
        val before = DriveLiveState.read()

        DriveLiveState.clear(nowElapsedMs = 20L)
        val after = DriveLiveState.read()

        assertEquals(DriveRunState.NONE, after.state)
        assertNull(after.driveId)
        assertNull(after.ownerUserId)
        assertNull(after.unfinishedSessionCount)
        assertNull(after.activeDurationMeasuredAtElapsedMs)
        assertNull(after.lastFixArrivalElapsedMs)
        assertNull(after.errorCode)
        assertNull(after.lastError)
        assertFalse(after.activeDurationRunning)
        assertFalse(after.serviceAlive)
        assertEquals(0L, after.activeDurationMs)
        assertEquals(0, after.pointCount)
        assertEquals(20L, after.publishedAtElapsedMs)
        assertTrue(after.sequence > before.sequence)
    }

    @Test
    fun jsWhitelistExcludesOwnershipAndInternalServiceEvidence() {
        val fields = running.copy(
            driveId = "drive-1",
            ownerUserId = "uid-secret",
            serviceAlive = true
        ).toJsFields(1_000L)

        val expectedKeys = setOf(
            "sequence",
            "processEpoch",
            "snapshotAgeMs",
            "driveId",
            "state",
            "unfinishedSessionCount",
            "startedAtMs",
            "activeDurationMs",
            "activeDurationRunning",
            "durationExtrapolationCapped",
            "distanceMeters",
            "pointCount",
            "lastPointAtMs",
            "lastFixAgeMs",
            "errorCode",
            "errorMessage"
        )

        assertEquals(expectedKeys, fields.keys)
        assertFalse(fields.containsKey("ownerUserId"))
        assertFalse(fields.containsKey("serviceAlive"))
        assertFalse(fields.values.contains("uid-secret"))
    }

    @Test
    fun jsFieldsComputeReadTimeValuesAndPreserveUnknownEvidence() {
        val stats = running.copy(
            sequence = 7L,
            publishedAtElapsedMs = 1_000L,
            activeDurationMs = 5_000L,
            lastFixArrivalElapsedMs = 900L,
            errorCode = LiveErrorCodes.STATE_SAVE_FAILED,
            lastError = "State could not be saved."
        )

        val fields = stats.toJsFields(4_000L)

        assertEquals(7L, fields["sequence"])
        assertEquals(3_000L, fields["snapshotAgeMs"])
        assertEquals(8_000L, fields["activeDurationMs"])
        assertEquals(3_100L, fields["lastFixAgeMs"])
        assertEquals(false, fields["durationExtrapolationCapped"])
        assertEquals(DriveLiveState.processEpoch, fields["processEpoch"])
        assertTrue(DriveLiveState.processEpoch.isNotBlank())
        assertEquals(
            LiveErrorCodes.STATE_SAVE_FAILED,
            fields["errorCode"]
        )
        assertEquals("State could not be saved.", fields["errorMessage"])

        val unknown = DriveLiveStats().toJsFields(1L)
        assertNull(unknown["lastFixAgeMs"])
        assertNull(unknown["unfinishedSessionCount"])
    }
}