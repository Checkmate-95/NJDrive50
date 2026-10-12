package com.njdrive50.app

import com.njdrive50.app.db.DrivePointEntity
import com.njdrive50.app.db.DriveSessionEntity
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class DriveLiveReaderReconciliationTest {

    private val elapsedNow = 2_000L
    private val wallNow = 20_000L
    private val emptySnapshot = DriveLiveStats(sequence = 4L)

    private val active = DriveLiveStats(
        sequence = 5L,
        publishedAtElapsedMs = 1_000L,
        driveId = "drive-1",
        ownerUserId = "private-owner",
        state = DriveRunState.ACTIVE,
        serviceAlive = true,
        startedAtMs = 1_000L,
        unfinishedSessionCount = 1,
        activeDurationMs = 8_000L,
        activeDurationRunning = true,
        activeDurationMeasuredAtElapsedMs = 1_000L,
        distanceMeters = 123.0,
        pointCount = 2
    )

    private val session = DriveSessionEntity(
        driveId = "drive-1",
        startedAtMs = 1_000L,
        endedAtMs = null,
        status = "ACTIVE",
        startLatitude = null,
        startLongitude = null,
        locationPermissionGranted = true,
        createdAtMs = 1_000L,
        updatedAtMs = 9_000L
    )

    private val runtime = DriveRuntimeState(
        driveId = "drive-1",
        startedAtMs = 1_000L,
        lastHeartbeatAtMs = 9_000L,
        ownerUserId = "private-owner"
    )

    private fun single(
        read: DriveRuntimeRead = DriveRuntimeRead.Valid(runtime),
        points: List<DrivePointEntity> = emptyList()
    ) = DriveLiveReader.SavedEvidence(
        sessionCount = 1,
        session = session,
        runtimeRead = read,
        points = points
    )

    private fun fields(
        evidence: DriveLiveReader.SavedEvidence,
        snapshot: DriveLiveStats = emptySnapshot,
        nowWallMs: Long = wallNow
    ): Map<String, Any?> = DriveLiveReader.roomFields(
        snapshot = snapshot,
        evidence = evidence,
        nowElapsedMs = elapsedNow,
        nowWallMs = nowWallMs
    )

    private fun point(
        time: Long,
        longitude: Double,
        driveId: String = "drive-1"
    ) = DrivePointEntity(
        driveId = driveId,
        timestampMs = time,
        elapsedRealtimeNanos = time * 1_000_000L,
        latitude = 0.0,
        longitude = longitude,
        speedMetersPerSecond = null,
        bearingDegrees = null,
        altitudeMeters = null,
        accuracyMeters = 5f,
        provider = "gps"
    )

    @Test
    fun usableLiveSnapshotSkipsSavedReads() = runBlocking {
        val result = DriveLiveReader.readFromSources(
            readSnapshot = { active },
            nowElapsedMs = { elapsedNow },
            readSavedFields = {
                error("Saved evidence must not be read.")
            }
        )

        assertEquals("LIVE", result["source"])
        assertEquals("ACTIVE", result["state"])
        assertEquals(9_000L, result["activeDurationMs"])
        assertEquals(123.0, result["distanceMeters"])
        assertEquals(false, result["reconciliationRequired"])
    }

    @Test
    fun emptyCacheReturnsNoneOnlyAfterSavedZeroCount() = runBlocking {
        var reads = 0

        val result = DriveLiveReader.readFromSources(
            readSnapshot = { emptySnapshot },
            nowElapsedMs = { elapsedNow },
            readSavedFields = { snapshot ->
                reads++
                fields(
                    DriveLiveReader.SavedEvidence(0),
                    snapshot
                )
            }
        )

        assertEquals(1, reads)
        assertEquals("ROOM", result["source"])
        assertEquals("NONE", result["state"])
        assertEquals(0, result["unfinishedSessionCount"])
        assertNull(result["driveId"])
        assertNull(result["snapshotAgeMs"])
        assertEquals(false, result["reconciliationRequired"])
    }

    @Test
    fun savedActiveAndPausedDrivesRemainReadOnlyRecoveryEvidence() {
        val activeFields = fields(single())

        assertEquals("RECOVERY_REQUIRED", activeFields["state"])
        assertEquals("RESUME", activeFields["recoveryDecision"])
        assertEquals(8_000L, activeFields["activeDurationMs"])
        assertEquals(false, activeFields["activeDurationRunning"])
        assertEquals(true, activeFields["reconciliationRequired"])
        assertNull(activeFields["lastFixAgeMs"])

        val paused = fields(
            single(
                DriveRuntimeRead.Valid(
                    runtime.copy(pausedAtMs = 7_000L)
                )
            )
        )

        assertEquals("KEEP_PAUSED", paused["recoveryDecision"])
        assertEquals("RECOVERY_REQUIRED", paused["state"])
        assertEquals(6_000L, paused["activeDurationMs"])
        assertEquals(false, paused["activeDurationRunning"])
    }

    @Test
    fun multipleSessionsDoNotSelectDriveOrInventTotals() {
        val result = fields(
            DriveLiveReader.SavedEvidence(2)
        )

        assertEquals("RECOVERY_REQUIRED", result["state"])
        assertEquals(2, result["unfinishedSessionCount"])
        assertNull(result["driveId"])
        assertNull(result["activeDurationMs"])
        assertNull(result["distanceMeters"])
        assertNull(result["pointCount"])
        assertNull(result["recoveryDecision"])
        assertEquals(true, result["reconciliationRequired"])
    }

    @Test
    fun unreadableOrMismatchedRuntimeNeverInventsDuration() {
        val reads = listOf(
            DriveRuntimeRead.Missing,
            DriveRuntimeRead.Corrupt("Invalid record."),
            DriveRuntimeRead.Unavailable("Unavailable storage."),
            DriveRuntimeRead.Valid(
                runtime.copy(driveId = "other")
            ),
            DriveRuntimeRead.Valid(
                runtime.copy(startedAtMs = 2_000L)
            )
        )

        for (read in reads) {
            val result = fields(single(read))

            assertEquals("HOLD_RUNTIME", result["recoveryDecision"])
            assertEquals("RECOVERY_REQUIRED", result["state"])
            assertNull(result["activeDurationMs"])
            assertEquals(false, result["activeDurationRunning"])
        }
    }

    @Test
    fun clockAndStaleDecisionsAreAdviceWithoutChangingSavedState() {
        val future = fields(
            single(
                DriveRuntimeRead.Valid(
                    runtime.copy(
                        lastHeartbeatAtMs = wallNow + 5_001L
                    )
                )
            )
        )

        assertEquals("HOLD_CLOCK", future["recoveryDecision"])
        assertEquals(
            LiveErrorCodes.CLOCK_CHANGED,
            future["errorCode"]
        )
        assertNull(future["activeDurationMs"])

        val stale = fields(
            single(),
            nowWallMs = runtime.lastHeartbeatAtMs +
                DriveRecoveryRules.STALE_THRESHOLD_MS + 1L
        )

        assertEquals("FINALIZE", stale["recoveryDecision"])
        assertEquals("RECOVERY_REQUIRED", stale["state"])
        assertEquals("ACTIVE", session.status)
        assertNull(session.endedAtMs)
        assertEquals(9_000L, runtime.lastHeartbeatAtMs)
    }

    @Test
    fun savedPointsReconstructDistanceCountAndLastTimestamp() {
        val result = fields(
            single(
                points = listOf(
                    point(3_000L, 0.0),
                    point(4_000L, 0.001)
                )
            )
        )

        assertEquals(2, result["pointCount"])
        assertEquals(4_000L, result["lastPointAtMs"])
        assertEquals(
            111.195,
            result["distanceMeters"] as Double,
            0.01
        )
        assertNull(result["lastFixAgeMs"])
    }

    @Test
    fun changingRuntimeEvidenceRetriesBeforeReturningSavedFields() =
        runBlocking {
            var reads = 0

            val result = DriveLiveReader.readFromSources(
                readSnapshot = { emptySnapshot },
                nowElapsedMs = { elapsedNow },
                readSavedFields = { snapshot ->
                    reads++

                    if (reads == 1) {
                        null
                    } else {
                        fields(single(), snapshot)
                    }
                }
            )

            assertEquals(2, reads)
            assertEquals("ROOM", result["source"])
            assertEquals("drive-1", result["driveId"])
        }

    @Test
    fun persistentlyChangingRuntimeRejectsAfterThreeReads() =
        runBlocking {
            var reads = 0

            try {
                DriveLiveReader.readFromSources(
                    readSnapshot = { emptySnapshot },
                    nowElapsedMs = { elapsedNow },
                    readSavedFields = {
                        reads++
                        null
                    }
                )

                fail("Expected StateChangingException.")
            } catch (_: DriveLiveReader.StateChangingException) {
                assertEquals(3, reads)
            }
        }

    @Test
    fun changedSnapshotDiscardsOlderSavedResultAndRetries() =
        runBlocking {
            var current = emptySnapshot
            var reads = 0

            val result = DriveLiveReader.readFromSources(
                readSnapshot = { current },
                nowElapsedMs = { elapsedNow },
                readSavedFields = { snapshot ->
                    reads++

                    if (reads == 1) {
                        current = current.copy(
                            sequence = current.sequence + 1L
                        )
                    }

                    fields(
                        DriveLiveReader.SavedEvidence(0),
                        snapshot
                    )
                }
            )

            assertEquals(2, reads)
            assertEquals(current.sequence, result["sequence"])
            assertEquals("ROOM", result["source"])
        }

    @Test
    fun continuousSnapshotChangesRejectInsteadOfGuessingNone() =
        runBlocking {
            var current = emptySnapshot
            var reads = 0

            try {
                DriveLiveReader.readFromSources(
                    readSnapshot = { current },
                    nowElapsedMs = { elapsedNow },
                    readSavedFields = { snapshot ->
                        reads++

                        current = current.copy(
                            sequence = current.sequence + 1L
                        )

                        fields(
                            DriveLiveReader.SavedEvidence(0),
                            snapshot
                        )
                    }
                )

                fail("Expected StateChangingException.")
            } catch (_: DriveLiveReader.StateChangingException) {
                assertEquals(3, reads)
            }
        }

    @Test
    fun newlyUsableLivePublicationWinsOverOlderSavedResult() =
        runBlocking {
            var current = emptySnapshot
            var reads = 0

            val result = DriveLiveReader.readFromSources(
                readSnapshot = { current },
                nowElapsedMs = { elapsedNow },
                readSavedFields = { snapshot ->
                    reads++

                    current = active.copy(
                        sequence = 10L,
                        distanceMeters = 456.0
                    )

                    fields(
                        DriveLiveReader.SavedEvidence(0),
                        snapshot
                    )
                }
            )

            assertEquals(1, reads)
            assertEquals("LIVE", result["source"])
            assertEquals("ACTIVE", result["state"])
            assertEquals(10L, result["sequence"])
            assertEquals(456.0, result["distanceMeters"])
        }

    @Test
    fun sourceFailuresAndCancellationPropagateWithoutFalseNone() =
        runBlocking {
            val errors = listOf(
                IllegalStateException("Storage failure."),
                CancellationException("Read cancelled.")
            )

            for (expected in errors) {
                var reads = 0

                try {
                    DriveLiveReader.readFromSources(
                        readSnapshot = { emptySnapshot },
                        nowElapsedMs = { elapsedNow },
                        readSavedFields = {
                            reads++
                            throw expected
                        }
                    )

                    fail("Expected the original source exception.")
                } catch (actual: Exception) {
                    assertSame(expected, actual)
                    assertEquals(1, reads)
                }
            }
        }

    @Test
    fun liveAndSavedFieldsExcludeOwnershipAndInternalServiceEvidence() =
        runBlocking {
            val live = DriveLiveReader.readFromSources(
                readSnapshot = { active },
                nowElapsedMs = { elapsedNow },
                readSavedFields = {
                    error("Unexpected saved read.")
                }
            )

            for (result in listOf(live, fields(single()))) {
                assertFalse(result.containsKey("ownerUserId"))
                assertFalse(result.containsKey("serviceAlive"))
                assertFalse(result.values.contains("private-owner"))
                assertTrue(result.containsKey("processEpoch"))
            }
        }

    @Test
    fun wrongDriveOrOutOfOrderPointsRejectInsteadOfInventingMileage() {
        val invalidLists = listOf(
            listOf(
                point(
                    3_000L,
                    0.0,
                    driveId = "other"
                )
            ),
            listOf(
                point(4_000L, 0.0),
                point(3_000L, 0.001)
            )
        )

        for (points in invalidLists) {
            try {
                fields(single(points = points))

                fail(
                    "Expected invalid stored-point evidence to be rejected."
                )
            } catch (_: IllegalStateException) {
                // Invalid stored evidence must not become plausible totals.
            }
        }
    }
}