package com.njdrive50.app

import com.njdrive50.app.db.DriveDistanceTracker
import com.njdrive50.app.db.DrivePointEntity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveProgressReplayTest {
    private fun point(time: Long, lat: Double = 40.0, driveId: String = "drive") =
        DrivePointEntity(
            driveId = driveId, timestampMs = time, elapsedRealtimeNanos = time * 1_000_000L,
            latitude = lat, longitude = -74.0, speedMetersPerSecond = null,
            bearingDegrees = null, altitudeMeters = null, accuracyMeters = 5f, provider = "gps"
        )

    @Test
    fun anEmptyReplayIsACompleteMeasuredZero() {
        val result = DriveDistanceTracker.replayForDrive("drive", emptyList())
        assertTrue(result.complete)
        assertEquals(0, result.pointCount)
        assertNull(result.lastPointAtMs)
        assertEquals(0.0, result.tracker.distanceMeters, 0.0)
    }

    @Test
    fun anOrderedReplayMatchesTheExistingIncrementalRules() {
        val points = listOf(point(1_000L), point(2_000L, 40.001), point(3_000L, 40.002))
        val expected = DriveDistanceTracker()
        points.forEach { expected.addPoint(it) }
        val result = DriveDistanceTracker.replayForDrive("drive", points)
        assertTrue(result.complete)
        assertEquals(expected.distanceMeters, result.tracker.distanceMeters, 0.0)
        assertEquals(3, result.pointCount)
        assertEquals(3_000L, result.lastPointAtMs)
    }

    @Test
    fun replayPreservesTheExistingGpsGapRule() {
        val result = DriveDistanceTracker.replayForDrive("drive",
            listOf(point(1_000L), point(70_000L, 41.0)))
        assertTrue(result.complete)
        assertEquals(0.0, result.tracker.distanceMeters, 0.0)
    }

    @Test
    fun aForeignFirstPointDoesNotBindTheTrackerOrThrow() {
        val result = DriveDistanceTracker.replayForDrive("drive",
            listOf(point(500L, driveId = "other"), point(1_000L), point(2_000L, 40.001)))
        assertFalse(result.complete)
        assertTrue(result.tracker.distanceMeters > 0.0)
    }

    @Test
    fun aRejectedOutOfOrderPointMarksMileageIncompleteWithoutThrowingOrDeletingRows() {
        val points = listOf(point(2_000L), point(1_000L), point(3_000L, 40.001))
        val original = points.toList()
        val result = DriveDistanceTracker.replayForDrive("drive", points)
        assertFalse(result.complete)
        assertEquals(3, result.pointCount)
        assertEquals(original, points)
        assertEquals(3_000L, result.lastPointAtMs)
    }

    @Test
    fun invalidCoordinatesDoNotPoisonTheReplacementTrackerWithNaN() {
        for (lat in listOf(Double.NaN, Double.POSITIVE_INFINITY, 91.0)) {
            val result = DriveDistanceTracker.replayForDrive("drive",
                listOf(point(1_000L), point(2_000L, lat), point(3_000L, 40.001)))
            assertFalse(result.complete)
            assertTrue(result.tracker.distanceMeters.isFinite())
        }
    }

    @Test
    fun unavailableMileageDoesNotFreezeTheNativeClockOrExposeItsPrivateFlag() {
        val stats = DriveLiveStats(
            state = DriveRunState.ACTIVE, activeDurationMs = 1_000L,
            activeDurationRunning = true, activeDurationMeasuredAtElapsedMs = 1_000L,
            distanceMeters = 123.0, distanceAvailable = false
        )
        val fields = stats.toJsFields(2_000L)
        assertNull(fields["distanceMeters"])
        assertEquals("ACTIVE", fields["state"])
        assertEquals(2_000L, fields["activeDurationMs"])
        assertFalse(fields.containsKey("distanceAvailable"))
        assertEquals(123.0, stats.copy(distanceAvailable = true).toJsFields(2_000L)["distanceMeters"])
    }
}
