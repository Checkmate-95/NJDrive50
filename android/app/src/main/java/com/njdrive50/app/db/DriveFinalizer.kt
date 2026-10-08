package com.njdrive50.app.db

import android.content.Context
import java.util.Date
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object DriveFinalizer {

    private const val MAX_ALLOWED_GAP_MS = 60_000L
    private const val MIN_DURATION_MS = 60_000L
    private const val MIN_DISTANCE_METERS = 50.0
    private const val MIN_POINT_COUNT = 3

    private data class Segment(
        val points: List<DrivePointEntity>
    )

    suspend fun finalizeDrive(
        context: Context,
        dao: DriveDao,
        session: DriveSessionEntity
    ): FinalizedDriveEntity = withContext(Dispatchers.IO) {

        val driveId = session.driveId
        val points = dao.getPointsForDrive(driveId)
        val now = System.currentTimeMillis()

        if (points.isEmpty()) {
            return@withContext FinalizedDriveEntity(
                driveId = driveId,
                startedAtMs = session.startedAtMs,
                endedAtMs = now,
                durationMs = now - session.startedAtMs,
                dayDurationMs = 0L,
                nightDurationMs = 0L,
                distanceMeters = null,
                verificationStatus = "INCOMPLETE",
                driveType = "UNKNOWN",
                pointCount = 0,
                finalizedAtMs = now,
                schemaVersion = 1
            )
        }

        val first = points.first()
        val last = points.last()

        // DAO returns points in timestamp order.
        // This tracker will also supply the service's live mileage.
        val distanceTracker = DriveDistanceTracker()
        for (point in points) {
            distanceTracker.addPoint(point)
        }
        val totalDistanceMeters = distanceTracker.distanceMeters

        // Retain the existing duration and lighting rules for this phase.
        // Gaps greater than 60 seconds separate recording segments.
        // Explicit pause handling and quality rules are separate changes.
        val segments = mutableListOf<Segment>()
        var currentSegment = mutableListOf(first)

        for (i in 0 until points.size - 1) {
            val current = points[i]
            val next = points[i + 1]
            val gapMs = next.timestampMs - current.timestampMs

            if (gapMs > MAX_ALLOWED_GAP_MS) {
                segments.add(Segment(currentSegment))
                currentSegment = mutableListOf(next)
            } else {
                currentSegment.add(next)
            }
        }
        segments.add(Segment(currentSegment))

        var totalDurationMs = 0L
        var totalDayMs = 0L
        var totalNightMs = 0L
        var anyUnverifiedSegment = false

        for (segment in segments) {
            val segmentPoints = segment.points
            if (segmentPoints.size < 2) continue

            val segmentStartMs = segmentPoints.first().timestampMs
            val segmentEndMs = segmentPoints.last().timestampMs

            totalDurationMs += segmentEndMs - segmentStartMs

            val split = SolarEngine.computeDayNightSplit(
                Date(segmentStartMs),
                Date(segmentEndMs)
            ) { date ->
                SolarEngine.getSolarWindowForDate(
                    first.latitude,
                    first.longitude,
                    date
                )
            }

            totalDayMs += (split.dayHours * 3_600_000.0).toLong()
            totalNightMs += (split.nightHours * 3_600_000.0).toLong()

            if (split.mode == "unverified") {
                anyUnverifiedSegment = true
            }
        }

        val driveType = when {
            totalDayMs > 0 && totalNightMs > 0 -> "MIXED"
            totalNightMs > 0 -> "NIGHT_ONLY"
            totalDayMs > 0 -> "DAY_ONLY"
            else -> "UNKNOWN"
        }

        val verificationStatus = when {
            totalDurationMs < MIN_DURATION_MS -> "ESTIMATED"
            points.size < MIN_POINT_COUNT -> "ESTIMATED"
            totalDistanceMeters < MIN_DISTANCE_METERS -> "ESTIMATED"
            anyUnverifiedSegment -> "ESTIMATED"
            else -> "VERIFIED"
        }

        FinalizedDriveEntity(
            driveId = driveId,
            startedAtMs = first.timestampMs,
            endedAtMs = last.timestampMs,
            durationMs = totalDurationMs,
            dayDurationMs = totalDayMs,
            nightDurationMs = totalNightMs,
            distanceMeters = totalDistanceMeters,
            verificationStatus = verificationStatus,
            driveType = driveType,
            pointCount = points.size,
            finalizedAtMs = now,
            schemaVersion = 1
        )
    }
}