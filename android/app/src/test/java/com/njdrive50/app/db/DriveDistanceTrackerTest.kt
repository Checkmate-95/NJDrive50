package com.njdrive50.app.db

import java.util.Random
import kotlin.math.*
import org.junit.Assert.*
import org.junit.Test

class DriveDistanceTrackerTest {

    private fun point(
        timestampMs: Long,
        latitude: Double,
        accuracy: Float? = 5f,
        driveId: String = "test-drive",
        id: Long = 0
    ): DrivePointEntity {
        return DrivePointEntity(
            id = id,
            driveId = driveId,
            timestampMs = timestampMs,
            elapsedRealtimeNanos = timestampMs * 1_000_000L,
            latitude = latitude,
            longitude = -74.3,
            speedMetersPerSecond = null,
            bearingDegrees = null,
            altitudeMeters = null,
            accuracyMeters = accuracy,
            provider = "test"
        )
    }

    private fun replay(points: List<DrivePointEntity>): Double {
        val tracker = DriveDistanceTracker()
        for (point in points) {
            assertEquals(
                DriveDistanceTracker.AddResult.APPLIED,
                tracker.addPoint(point)
            )
        }
        return tracker.distanceMeters
    }

    @Test
    fun smallMovementIsNotDiscarded() {
        val distance = replay(
            listOf(
                point(0, 40.0),
                point(1_000, 40.0001)
            )
        )

        // 0.0001 degree of latitude is approximately 11.12 meters.
        assertEquals(11.1195, distance, 0.01)
    }

    @Test
    fun gapBoundaryIsStrictlyGreaterThanSixtySeconds() {
        val atBoundary = replay(
            listOf(
                point(0, 40.0),
                point(60_000, 40.001)
            )
        )

        val beyondBoundary = replay(
            listOf(
                point(0, 40.0),
                point(60_001, 40.001)
            )
        )

        assertEquals(111.1949, atBoundary, 0.01)
        assertEquals(0.0, beyondBoundary, 0.0)
    }

    @Test
    fun accuracyFallbackMatchesTheExistingBehavior() {
        val tracker = DriveDistanceTracker()

        tracker.addPoint(point(0, 40.0, 30.1f))
        tracker.addPoint(point(1_000, 40.001, 100f))

        // No accepted points: existing behavior uses all points.
        assertEquals(111.1949, tracker.distanceMeters, 0.01)

        tracker.addPoint(point(2_000, 40.002, 30f))

        // One accepted point: no accepted pair contributes distance.
        assertEquals(0.0, tracker.distanceMeters, 0.0)

        tracker.addPoint(point(3_000, 40.003, null))

        // Missing accuracy qualifies, matching the existing finalizer.
        assertEquals(111.1949, tracker.distanceMeters, 0.01)
    }

    @Test
    fun equalTimestampsAreAcceptedInSuppliedOrder() {
        val tracker = DriveDistanceTracker()

        assertEquals(
            DriveDistanceTracker.AddResult.APPLIED,
            tracker.addPoint(point(1_000, 40.0, id = 1))
        )
        assertEquals(
            DriveDistanceTracker.AddResult.APPLIED,
            tracker.addPoint(point(1_000, 40.001, id = 2))
        )

        assertEquals(111.1949, tracker.distanceMeters, 0.01)
        assertFalse(tracker.needsRebuild)
    }

    @Test
    fun outOfOrderPointRequiresReplayWithoutChangingCurrentDistance() {
        val first = point(0, 40.0, id = 1)
        val later = point(2_000, 40.002, id = 2)
        val delayed = point(1_000, 40.003, id = 3)

        val tracker = DriveDistanceTracker()
        tracker.addPoint(first)
        tracker.addPoint(later)
        val before = tracker.distanceMeters

        assertEquals(
            DriveDistanceTracker.AddResult.OUT_OF_ORDER,
            tracker.addPoint(delayed)
        )

        assertEquals(before, tracker.distanceMeters, 0.0)
        assertEquals(1L, tracker.outOfOrderPointCount)
        assertTrue(tracker.needsRebuild)

        // Simulate rebuilding from the DAO's deterministic order.
        val ordered = listOf(first, later, delayed).sortedWith(
            compareBy<DrivePointEntity> { it.timestampMs }
                .thenBy { it.id }
        )

        tracker.reset()
        for (point in ordered) {
            assertEquals(
                DriveDistanceTracker.AddResult.APPLIED,
                tracker.addPoint(point)
            )
        }

        assertFalse(tracker.needsRebuild)
        assertEquals(0L, tracker.outOfOrderPointCount)
        assertEquals(
            oldFinalizerDistance(ordered),
            tracker.distanceMeters,
            0.000001
        )
    }

    @Test
    fun driveBindingSurvivesGapsAndResetClearsIt() {
        val tracker = DriveDistanceTracker()
        tracker.addPoint(point(0, 40.0))
        tracker.addPoint(point(60_001, 40.001))
        tracker.addPoint(point(61_001, 40.002))
        val before = tracker.distanceMeters

        assertEquals(
            DriveDistanceTracker.AddResult.WRONG_DRIVE,
            tracker.addPoint(
                point(200_000, 41.0, driveId = "other-drive")
            )
        )
        assertEquals(before, tracker.distanceMeters, 0.0)
        assertEquals(1L, tracker.wrongDriveCount)

        tracker.addPoint(point(60_500, 40.003))
        assertTrue(tracker.needsRebuild)

        tracker.reset()

        assertEquals(0.0, tracker.distanceMeters, 0.0)
        assertEquals(0L, tracker.wrongDriveCount)
        assertEquals(0L, tracker.outOfOrderPointCount)
        assertFalse(tracker.needsRebuild)
        assertEquals(
            DriveDistanceTracker.AddResult.APPLIED,
            tracker.addPoint(
                point(0, 41.0, driveId = "other-drive")
            )
        )
    }

    @Test
    fun seededDrivesMatchOldFinalizerAtEveryPrefix() {
        val random = Random(20261008L)
        val accuracyChoices = listOf<Float?>(
            null, 5f, 30f, 30.1f, 100f
        )
        val gapChoices = longArrayOf(
            0L, 500L, 1_000L, 60_000L, 60_001L, 120_000L
        )

        repeat(40) { driveIndex ->
            val tracker = DriveDistanceTracker()
            val points = mutableListOf<DrivePointEntity>()
            var timestamp = 0L
            var latitude = 40.0

            repeat(80) { pointIndex ->
                timestamp += gapChoices[
                    random.nextInt(gapChoices.size)
                ]
                latitude += (random.nextDouble() - 0.5) * 0.002

                val next = point(
                    timestampMs = timestamp,
                    latitude = latitude,
                    accuracy = accuracyChoices[
                        random.nextInt(accuracyChoices.size)
                    ],
                    id = pointIndex.toLong() + 1
                )
                points.add(next)

                assertEquals(
                    DriveDistanceTracker.AddResult.APPLIED,
                    tracker.addPoint(next)
                )
                assertEquals(
                    "Drive $driveIndex, prefix ${points.size}",
                    oldFinalizerDistance(points),
                    tracker.distanceMeters,
                    0.000001
                )
            }

            assertEquals(
                tracker.distanceMeters,
                replay(points),
                0.000001
            )
        }
    }

    /**
     * Reference calculation transcribed from the previous finalizer:
     * split on >60 s gaps, select reliable points globally, then apply
     * the original per-segment fallback and haversine sum.
     */
    private fun oldFinalizerDistance(
        points: List<DrivePointEntity>
    ): Double {
        if (points.isEmpty()) return 0.0

        val segments = mutableListOf<List<DrivePointEntity>>()
        var current = mutableListOf(points.first())

        for (i in 0 until points.size - 1) {
            val next = points[i + 1]
            val gap = next.timestampMs - points[i].timestampMs

            if (gap > 60_000L) {
                segments.add(current)
                current = mutableListOf(next)
            } else {
                current.add(next)
            }
        }
        segments.add(current)

        val reliable = points.filter {
            it.accuracyMeters == null || it.accuracyMeters <= 30f
        }.ifEmpty { points }.toHashSet()

        var distance = 0.0

        for (segment in segments) {
            if (segment.size < 2) continue

            val selected = segment.filter {
                reliable.contains(it)
            }.ifEmpty { segment }

            for (i in 0 until selected.size - 1) {
                val first = selected[i]
                val second = selected[i + 1]
                val dLat = Math.toRadians(
                    second.latitude - first.latitude
                )
                val dLon = Math.toRadians(
                    second.longitude - first.longitude
                )

                val a = sin(dLat / 2).pow(2.0) +
                    cos(Math.toRadians(first.latitude)) *
                    cos(Math.toRadians(second.latitude)) *
                    sin(dLon / 2).pow(2.0)

                distance += 6_371_000.0 * 2 *
                    atan2(sqrt(a), sqrt(1 - a))
            }
        }

        return distance
    }
}