package com.njdrive50.app

import com.njdrive50.app.db.DriveSessionEntity
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveStartCleanupTest {
    private val session = DriveSessionEntity(
        driveId = "new-drive", startedAtMs = 1_000L, endedAtMs = null,
        status = "ACTIVE", startLatitude = null, startLongitude = null,
        locationPermissionGranted = true, createdAtMs = 1_000L, updatedAtMs = 1_000L
    )
    private val setup = DriveRuntimeState(
        driveId = "new-drive", startedAtMs = 1_000L, lastHeartbeatAtMs = 2_000L,
        pausedAtMs = 1_000L, ownerUserId = "owner"
    )
    private fun attempt(createdHere: Boolean = true, owner: String? = "owner") =
        DriveStartAttempt("new-drive", 1_000L, owner, createdHere)

    @Test
    fun aFreshFailedStartWithNoMetadataCanBeDiscarded() {
        assertTrue(attempt().mayDiscard(session, 0L, false, DriveRuntimeRead.Missing))
    }

    @Test
    fun aFreshFailedStartStillInItsSetupPauseCanBeDiscarded() {
        assertTrue(attempt().mayDiscard(session, 0L, false, DriveRuntimeRead.Valid(setup)))
    }

    @Test
    fun anExistingSessionCannotAcquireFreshCreationProof() {
        assertFalse(attempt(false).mayDiscard(session, 0L, false, DriveRuntimeRead.Missing))
        assertFalse(attempt(false).mayDiscard(session, 0L, false, DriveRuntimeRead.Valid(setup)))
    }

    @Test
    fun recordingThatBeganBeforeTheFirstGpsPointIsPreserved() {
        val attempt = attempt()
        attempt.markRecordingStarted()
        assertFalse(attempt.mayDiscard(session, 0L, false, DriveRuntimeRead.Valid(setup)))
        assertFalse(attempt.mayDiscard(session, 0L, false, DriveRuntimeRead.Missing))
    }

    @Test
    fun savedPointsOrAFinalizedRecordAlwaysPreventDeletion() {
        assertFalse(attempt().mayDiscard(session, 1L, false, DriveRuntimeRead.Valid(setup)))
        assertFalse(attempt().mayDiscard(session, 0L, true, DriveRuntimeRead.Valid(setup)))
        assertFalse(attempt().mayDiscard(session, -1L, false, DriveRuntimeRead.Valid(setup)))
    }

    @Test
    fun aMissingChangedOrEndedRoomSessionIsPreserved() {
        val changed = listOf(null, session.copy(driveId = "other"),
            session.copy(startedAtMs = 999L), session.copy(status = "FINALIZED"),
            session.copy(endedAtMs = 2_000L))
        for (row in changed) {
            assertFalse(attempt().mayDiscard(row, 0L, false, DriveRuntimeRead.Valid(setup)))
        }
    }

    @Test
    fun ownershipAndRuntimeIdentityMustMatchTheNewSession() {
        for (state in listOf(setup.copy(ownerUserId = "other"), setup.copy(ownerUserId = null),
            setup.copy(driveId = "other"), setup.copy(startedAtMs = 999L))) {
            assertFalse(attempt().mayDiscard(session, 0L, false, DriveRuntimeRead.Valid(state)))
        }
        assertFalse(attempt(owner = null).mayDiscard(session, 0L, false, DriveRuntimeRead.Missing))
    }

    @Test
    fun unreadableRuntimeEvidenceIsNeverGuessedToBeEmpty() {
        assertFalse(attempt().mayDiscard(session, 0L, false, DriveRuntimeRead.Corrupt("Invalid")))
        assertFalse(attempt().mayDiscard(session, 0L, false, DriveRuntimeRead.Unavailable("Unavailable")))
    }

    @Test
    fun evidenceThatSetupWasClosedIsPreservedEvenWithZeroPoints() {
        assertFalse(attempt().mayDiscard(session, 0L, false,
            DriveRuntimeRead.Valid(setup.copy(pausedAtMs = null))))
        assertFalse(attempt().mayDiscard(session, 0L, false,
            DriveRuntimeRead.Valid(setup.copy(completedPauses = listOf(DrivePauseInterval(1_000L, 1_500L))))))
    }

    @Test
    fun aLaterDeliberatePauseOrInvalidHeartbeatCannotBeTreatedAsSetup() {
        assertFalse(attempt().mayDiscard(session, 0L, false,
            DriveRuntimeRead.Valid(setup.copy(pausedAtMs = 1_500L))))
        assertFalse(attempt().mayDiscard(session, 0L, false,
            DriveRuntimeRead.Valid(setup.copy(lastHeartbeatAtMs = 999L))))
    }
}
