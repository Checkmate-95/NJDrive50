package com.njdrive50.app.db

import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Incremental distance calculation using the current finalizer rules.
 *
 * Access must be serialized by the caller.
 * Out-of-order points remain in the database; the caller must rebuild
 * from DAO-ordered points when needsRebuild becomes true.
 */
class DriveDistanceTracker {

    enum class AddResult {
        APPLIED,
        OUT_OF_ORDER,
        WRONG_DRIVE
    }

    data class ReplayResult(
        val tracker: DriveDistanceTracker,
        val pointCount: Int,
        val lastPointAtMs: Long?,
        val complete: Boolean
    )

    companion object {
        private const val MAX_ACCEPTABLE_ACCURACY_METERS = 30f
        private const val MAX_ALLOWED_GAP_MS = 60_000L
        private const val EARTH_RADIUS_METERS = 6_371_000.0
        /** Replay never discards raw rows or changes the incremental rules. */
        fun replayForDrive(driveId: String, points: List<DrivePointEntity>): ReplayResult {
            require(driveId.isNotBlank())
            val tracker = DriveDistanceTracker()
            var rejected = 0
            for (point in points) {
                if (point.driveId != driveId || !point.latitude.isFinite() ||
                    !point.longitude.isFinite() || point.latitude !in -90.0..90.0 ||
                    point.longitude !in -180.0..180.0) {
                    rejected++
                    continue
                }
                if (tracker.addPoint(point) != AddResult.APPLIED) rejected++
            }
            return ReplayResult(tracker, points.size, points.maxOfOrNull { it.timestampMs },
                rejected == 0 && !tracker.needsRebuild &&
                    tracker.distanceMeters.isFinite() && tracker.distanceMeters >= 0.0)
        }

    }

    private var boundDriveId: String? = null

    var needsRebuild: Boolean = false
        private set

    var outOfOrderPointCount: Long = 0
        private set

    var wrongDriveCount: Long = 0
        private set

    private var completedDistanceMeters = 0.0
    private var segmentAllDistanceMeters = 0.0
    private var segmentAcceptedDistanceMeters = 0.0
    private var segmentAcceptedPointCount = 0L

    private var previousPoint: DrivePointEntity? = null
    private var previousAcceptedPoint: DrivePointEntity? = null

    val distanceMeters: Double
        get() = completedDistanceMeters + currentSegmentDistance()

    fun addPoint(point: DrivePointEntity): AddResult {
        val bound = boundDriveId

        if (bound != null && point.driveId != bound) {
            wrongDriveCount++
            return AddResult.WRONG_DRIVE
        }

        val previous = previousPoint

        if (previous != null && point.timestampMs < previous.timestampMs) {
            outOfOrderPointCount++
            needsRebuild = true
            return AddResult.OUT_OF_ORDER
        }

        if (bound == null) {
            boundDriveId = point.driveId
        }

        if (previous != null) {
            val gapMs = point.timestampMs - previous.timestampMs

            if (gapMs > MAX_ALLOWED_GAP_MS) {
                completedDistanceMeters += currentSegmentDistance()
                clearCurrentSegment()
            }
        }

        previousPoint?.let {
            segmentAllDistanceMeters += distanceBetween(it, point)
        }

        val accepted = point.accuracyMeters == null ||
            point.accuracyMeters <= MAX_ACCEPTABLE_ACCURACY_METERS

        if (accepted) {
            previousAcceptedPoint?.let {
                segmentAcceptedDistanceMeters += distanceBetween(it, point)
            }

            previousAcceptedPoint = point
            segmentAcceptedPointCount++
        }

        previousPoint = point
        return AddResult.APPLIED
    }

    /**
     * Clears the calculation and diagnostics.
     * To rebuild, reset and replay all points in DAO order.
     */
    fun reset() {
        boundDriveId = null
        needsRebuild = false
        outOfOrderPointCount = 0
        wrongDriveCount = 0
        completedDistanceMeters = 0.0
        clearCurrentSegment()
    }

    private fun currentSegmentDistance(): Double {
        return if (segmentAcceptedPointCount > 0) {
            segmentAcceptedDistanceMeters
        } else {
            segmentAllDistanceMeters
        }
    }

    private fun clearCurrentSegment() {
        segmentAllDistanceMeters = 0.0
        segmentAcceptedDistanceMeters = 0.0
        segmentAcceptedPointCount = 0
        previousPoint = null
        previousAcceptedPoint = null
    }

    private fun distanceBetween(
        first: DrivePointEntity,
        second: DrivePointEntity
    ): Double {
        val latitudeDifference = Math.toRadians(
            second.latitude - first.latitude
        )
        val longitudeDifference = Math.toRadians(
            second.longitude - first.longitude
        )

        val latitudeSin = sin(latitudeDifference / 2.0)
        val longitudeSin = sin(longitudeDifference / 2.0)

        val a = (
            latitudeSin * latitudeSin +
                cos(Math.toRadians(first.latitude)) *
                cos(Math.toRadians(second.latitude)) *
                longitudeSin * longitudeSin
            ).coerceIn(0.0, 1.0)

        val centralAngle = 2.0 * atan2(sqrt(a), sqrt(1.0 - a))

        return EARTH_RADIUS_METERS * centralAngle
    }
}
