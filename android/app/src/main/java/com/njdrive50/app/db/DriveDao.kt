package com.njdrive50.app.db

import android.database.Cursor
import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update

@Dao
interface DriveDao {

    /** Every retained Room drive ID, including rows whose ownership metadata is missing. */
    @Query("""
        SELECT driveId FROM drive_sessions
        UNION
        SELECT driveId FROM finalized_drives
        UNION
        SELECT driveId FROM drive_points
        ORDER BY driveId
    """)
    suspend fun getAllDriveIdsForDeletion(): List<String>

    // Raw GPS evidence

    @Insert
    suspend fun insertPoint(point: DrivePointEntity)

    @Insert
    suspend fun insertPoints(points: List<DrivePointEntity>)

    @Query("""
        SELECT * FROM drive_points
        WHERE driveId = :driveId
        ORDER BY timestampMs ASC, id ASC
    """)
    suspend fun getPointsForDrive(
        driveId: String
    ): List<DrivePointEntity>

    @Query("""
        SELECT MAX(timestampMs) FROM drive_points
        WHERE driveId = :driveId
    """)
    suspend fun getLastPointTimestamp(driveId: String): Long?

    @Query("""
        SELECT COUNT(*) FROM drive_points
        WHERE driveId = :driveId
    """)
    suspend fun getPointCountForDrive(driveId: String): Long

    /**
     * Ordered, valid map coordinates without creating an entity list.
     *
     * This is a blocking query. Open, read, and close the cursor on the
     * Room transaction context used by the route reader, off Main.
     * The caller must close it with use {}.
     * Filtering affects the map preview only; raw GPS rows are retained.
     */
    @Query("""
        SELECT id, timestampMs, latitude, longitude
        FROM drive_points
        WHERE driveId = :driveId
          AND latitude BETWEEN -90.0 AND 90.0
          AND longitude BETWEEN -180.0 AND 180.0
        ORDER BY timestampMs ASC, id ASC
    """)
    fun getRouteCursor(driveId: String): Cursor

    @Query("DELETE FROM drive_points WHERE driveId = :driveId")
    suspend fun deletePointsForDrive(driveId: String)

    @Query("DELETE FROM drive_points")
    suspend fun deleteAllPoints()

    // Active/in-progress sessions

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertSession(session: DriveSessionEntity)

    @Query("""
        SELECT * FROM drive_sessions
        WHERE driveId = :driveId
        LIMIT 1
    """)
    suspend fun getSession(driveId: String): DriveSessionEntity?

    @Update
    suspend fun updateSession(session: DriveSessionEntity)

    @Query("""
        SELECT * FROM drive_sessions
        WHERE status = 'ACTIVE'
        LIMIT 1
    """)
    suspend fun getActiveSession(): DriveSessionEntity?

    @Query("""
        SELECT * FROM drive_sessions
        WHERE status = 'ACTIVE'
        ORDER BY startedAtMs ASC, driveId ASC
    """)
    suspend fun getActiveSessions(): List<DriveSessionEntity>

    @Query("DELETE FROM drive_sessions WHERE driveId = :driveId")
    suspend fun deleteSession(driveId: String)

    @Query("DELETE FROM drive_sessions")
    suspend fun deleteAllSessions()

    // Finalized drives

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertFinalizedDrive(drive: FinalizedDriveEntity)

    @Query("""
        SELECT * FROM finalized_drives
        WHERE driveId = :driveId
        LIMIT 1
    """)
    suspend fun getFinalizedDrive(
        driveId: String
    ): FinalizedDriveEntity?

    @Query("""
        SELECT * FROM finalized_drives
        WHERE startedAtMs BETWEEN :fromMs AND :toMs
        ORDER BY startedAtMs DESC
    """)
    suspend fun getFinalizedDrivesInRange(
        fromMs: Long,
        toMs: Long
    ): List<FinalizedDriveEntity>

    /** Bounded keyset page. Ownership is checked by the plugin before exposure. */
    @Query("""
        SELECT * FROM finalized_drives
        WHERE finalizedAtMs > :afterFinalizedAtMs
           OR (finalizedAtMs = :afterFinalizedAtMs AND driveId > :afterDriveId)
        ORDER BY finalizedAtMs ASC, driveId ASC
        LIMIT :limit
    """)
    suspend fun getFinalizedPage(
        afterFinalizedAtMs: Long,
        afterDriveId: String,
        limit: Int
    ): List<FinalizedDriveEntity>

    @Query("DELETE FROM finalized_drives WHERE driveId = :driveId")
    suspend fun deleteFinalizedDrive(driveId: String)

    @Query("DELETE FROM finalized_drives")
    suspend fun deleteAllFinalizedDrives()
}
