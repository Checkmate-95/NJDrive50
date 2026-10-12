package com.njdrive50.app

import android.database.Cursor
import androidx.room.withTransaction
import com.njdrive50.app.db.DriveDatabase
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext

internal data class DriveRouteCoord(
    val lat: Double,
    val lng: Double,
    val timestampMs: Long,
    val breakBefore: Boolean
)

internal data class DriveRoutePreview(
    val driveId: String,
    val pointCount: Long,
    val validPointCount: Int,
    val returnedPointCount: Int,
    val downsampled: Boolean,
    val routeCoords: List<DriveRouteCoord>
)

/**
 * Read-only map preview of native GPS evidence.
 *
 * Coordinates are for display, not recalculating mileage or drive hours.
 * Sampling does not modify raw points or finalized records.
 * All cursor access stays inside the off-Main Room transaction.
 */
internal object DriveRouteReader {

    const val DEFAULT_MAX_POINTS = 1_000
    const val HARD_MAX_POINTS = 2_000

    // Matches the current distance tracker's maximum GPS segment gap.
    private const val MAX_CONNECTED_GAP_MS = 60_000L

    internal class DriveNotFoundException : Exception(
        "No native drive record exists for this drive."
    )

    suspend fun read(
        database: DriveDatabase,
        driveId: String,
        maxPoints: Int = DEFAULT_MAX_POINTS
    ): DriveRoutePreview {
        require(driveId.isNotBlank()) {
            "driveId is required."
        }

        require(maxPoints in 2..HARD_MAX_POINTS) {
            "maxPoints must be between 2 and $HARD_MAX_POINTS."
        }

        return withContext(Dispatchers.IO) {
            database.withTransaction {
                val dao = database.driveDao()
                val session = dao.getSession(driveId)

                if (
                    session == null &&
                    dao.getFinalizedDrive(driveId) == null
                ) {
                    throw DriveNotFoundException()
                }

                val pointCount = dao.getPointCountForDrive(driveId)

                dao.getRouteCursor(driveId).use { cursor ->
                    val validPointCount = cursor.count
                    val routeCoords = sampleCursor(cursor, maxPoints)

                    check(validPointCount.toLong() <= pointCount) {
                        "Route evidence counts were inconsistent."
                    }

                    DriveRoutePreview(
                        driveId = driveId,
                        pointCount = pointCount,
                        validPointCount = validPointCount,
                        returnedPointCount = routeCoords.size,
                        downsampled = validPointCount > routeCoords.size,
                        routeCoords = routeCoords
                    )
                }
            }
        }
    }

    /**
     * Uniform indices with the first and last valid points retained.
     * Long multiplication prevents overflow for large point counts.
     */
    internal fun sampleIndices(
        pointCount: Int,
        maxPoints: Int
    ): IntArray {
        require(pointCount >= 0) {
            "pointCount must be nonnegative."
        }

        require(maxPoints in 2..HARD_MAX_POINTS) {
            "maxPoints must be between 2 and $HARD_MAX_POINTS."
        }

        if (pointCount <= maxPoints) {
            return IntArray(pointCount) { it }
        }

        return IntArray(maxPoints) { index ->
            (
                index.toLong() * (pointCount - 1).toLong() /
                    (maxPoints - 1).toLong()
            ).toInt()
        }
    }

    private suspend fun sampleCursor(
        cursor: Cursor,
        maxPoints: Int
    ): List<DriveRouteCoord> {
        val indices = sampleIndices(cursor.count, maxPoints)
        if (indices.isEmpty()) return emptyList()

        val timestampColumn =
            cursor.getColumnIndexOrThrow("timestampMs")
        val latitudeColumn =
            cursor.getColumnIndexOrThrow("latitude")
        val longitudeColumn =
            cursor.getColumnIndexOrThrow("longitude")

        val coroutineContext = currentCoroutineContext()
        val selected = ArrayList<DriveRouteCoord>(indices.size)

        var rowIndex = 0
        var nextSelectedIndex = 0
        var previousTimestampMs: Long? = null
        var breakBeforeNextSelectedPoint = true

        cursor.moveToPosition(-1)

        // Scan all valid rows to retain gap evidence even when a point
        // inside a gap boundary is omitted from the sampled preview.
        while (cursor.moveToNext()) {
            if (rowIndex % 256 == 0) {
                coroutineContext.ensureActive()
            }

            val timestampMs = cursor.getLong(timestampColumn)
            val previous = previousTimestampMs

            if (
                previous != null &&
                timestampMs > previous &&
                timestampMs - previous > MAX_CONNECTED_GAP_MS
            ) {
                breakBeforeNextSelectedPoint = true
            }

            if (
                nextSelectedIndex < indices.size &&
                rowIndex == indices[nextSelectedIndex]
            ) {
                val lat = cursor.getDouble(latitudeColumn)
                val lng = cursor.getDouble(longitudeColumn)

                check(
                    lat.isFinite() && lat in -90.0..90.0 &&
                        lng.isFinite() && lng in -180.0..180.0
                ) {
                    "Route contains invalid coordinate evidence."
                }

                selected.add(
                    DriveRouteCoord(
                        lat = lat,
                        lng = lng,
                        timestampMs = timestampMs,
                        breakBefore = breakBeforeNextSelectedPoint
                    )
                )

                breakBeforeNextSelectedPoint = false
                nextSelectedIndex++
            }

            previousTimestampMs = timestampMs
            rowIndex++
        }

        coroutineContext.ensureActive()

        check(selected.size == indices.size) {
            "Route evidence changed while sampling."
        }

        return selected.toList()
    }
}