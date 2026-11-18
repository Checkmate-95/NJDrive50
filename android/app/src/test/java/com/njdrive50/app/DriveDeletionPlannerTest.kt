package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.fail
import org.junit.Test

class DriveDeletionPlannerTest {
    private fun record(
        id: String = "saved-drive",
        owner: String? = "current-account",
        status: String? = "FINALIZED",
        sessionStart: Long? = 1_000L,
        finalizedStart: Long? = 1_000L
    ) = DriveDeletionPlanner.Record(
        driveId = id,
        runtime = DriveRuntimeRead.Valid(
            DriveRuntimeState(id, 1_000L, 2_000L, ownerUserId = owner)
        ),
        sessionStartedAtMs = sessionStart,
        finalizedStartedAtMs = finalizedStart,
        sessionStatus = status
    )

    private fun rejected(code: String, records: List<DriveDeletionPlanner.Record>, strict: Boolean = true) {
        try {
            DriveDeletionPlanner.ownedIds("current-account", records, strict)
            fail("Expected deletion to be rejected.")
        } catch (error: DriveOwnership.AccessException) {
            assertEquals(code, error.code)
            assertFalse(error.message.orEmpty().contains("current-account"))
            assertFalse(error.message.orEmpty().contains("other-account"))
        }
    }

    @Test fun deletesOnlyKnownCurrentAccountRecords() {
        val records = listOf(record(), record("foreign", "other-account"))
        assertEquals(listOf("saved-drive"), DriveDeletionPlanner.ownedIds("current-account", records, true))
    }

    @Test fun roomOnlyRecordWithMissingMetadataRejectsTheEntireBatch() {
        rejected("OWNER_UNKNOWN", listOf(record(), DriveDeletionPlanner.Record("orphan", DriveRuntimeRead.Missing)))
    }

    @Test fun corruptMetadataRejectsTheEntireBatch() {
        rejected("OWNER_UNKNOWN", listOf(record(), DriveDeletionPlanner.Record("corrupt", DriveRuntimeRead.Corrupt("bad record"))))
    }

    @Test fun unknownOwnerIsNeverAssignedToTheCaller() {
        rejected("OWNER_UNKNOWN", listOf(record(owner = null)))
    }

    @Test fun wrongMetadataIdRejectsDeletion() {
        rejected("OWNER_UNKNOWN", listOf(record().copy(driveId = "different-id")))
    }

    @Test fun temporaryReadFailureDoesNotBecomeMissingData() {
        rejected("RUNTIME_UNAVAILABLE", listOf(DriveDeletionPlanner.Record("unavailable", DriveRuntimeRead.Unavailable("retry"))))
    }

    @Test fun activeDriveCannotBeDeleted() {
        rejected("DRIVE_STILL_ACTIVE", listOf(record(status = "ACTIVE")))
    }

    @Test fun stoppingDriveCannotBeDeleted() {
        rejected("DRIVE_STILL_ACTIVE", listOf(record(status = "STOPPING")))
    }

    @Test fun mismatchedSessionStartRejectsDeletion() {
        rejected("RUNTIME_INVALID", listOf(record(sessionStart = 999L)))
    }

    @Test fun mismatchedFinalizedStartRejectsDeletion() {
        rejected("RUNTIME_INVALID", listOf(record(finalizedStart = 999L)))
    }

    @Test fun metadataLeftAfterRoomCleanupIsRetryable() {
        val record = record(status = null, sessionStart = null, finalizedStart = null)
        assertEquals(listOf("saved-drive"), DriveDeletionPlanner.ownedIds("current-account", listOf(record), true))
    }

    @Test fun emptySnapshotIsAnIdempotentSuccess() {
        assertEquals(emptyList<String>(), DriveDeletionPlanner.ownedIds("current-account", emptyList(), true))
    }

    @Test fun practiceOnlyCheckDoesNotClaimToDeleteSavedUnknownRecords() {
        val records = listOf(record(), DriveDeletionPlanner.Record("legacy", DriveRuntimeRead.Missing))
        assertEquals(listOf("saved-drive"), DriveDeletionPlanner.ownedIds("current-account", records, false))
    }

    @Test fun practiceOnlyCheckStillRejectsAnActiveOwnedDrive() {
        rejected("DRIVE_STILL_ACTIVE", listOf(record(status = "ACTIVE")), strict = false)
    }

    @Test fun blankAccountCannotCreateADeletionPlan() {
        try {
            DriveDeletionPlanner.ownedIds("", listOf(record()), true)
            fail("Expected authentication failure.")
        } catch (error: DriveOwnership.AccessException) {
            assertEquals("AUTH_REQUIRED", error.code)
        }
    }

    private fun reviewed(owner: String = "current-account") = DriveDeletionPlanner.Record(
        driveId = "legacy-drive",
        runtime = DriveRuntimeRead.Missing,
        sessionStartedAtMs = 1_000L,
        finalizedStartedAtMs = 1_250L,
        sessionStatus = "FINALIZED",
        reviewedOwnership = DriveDeletionPlanner.ReviewedOwnership(owner, 1_000L, 1_250L)
    )

    @Test fun exactReviewedLegacyProofAllowsOnlyItsOwnerDeletion() {
        assertEquals(listOf("legacy-drive"), DriveDeletionPlanner.ownedIds("current-account", listOf(reviewed()), true))
    }

    @Test fun reviewedForeignLegacyDriveIsPreserved() {
        assertEquals(listOf("saved-drive"), DriveDeletionPlanner.ownedIds("current-account", listOf(record(), reviewed("other-account")), true))
    }

    @Test fun reviewDoesNotInventIdenticalLegacyTimestamps() {
        val legacy = reviewed()
        assertEquals(1_000L, legacy.sessionStartedAtMs)
        assertEquals(1_250L, legacy.finalizedStartedAtMs)
        assertEquals(listOf("legacy-drive"), DriveDeletionPlanner.ownedIds("current-account", listOf(legacy), true))
    }

    @Test fun reviewedSessionTimestampMismatchRejectsWholeBatch() {
        rejected("OWNER_UNKNOWN", listOf(record(), reviewed().copy(sessionStartedAtMs = 999L)))
    }

    @Test fun reviewedFinalizedTimestampMismatchRejectsWholeBatch() {
        rejected("OWNER_UNKNOWN", listOf(record(), reviewed().copy(finalizedStartedAtMs = 999L)))
    }

    @Test fun foreignReviewMismatchAlsoBlocksDeletion() {
        rejected("OWNER_UNKNOWN", listOf(record(), reviewed("other-account").copy(finalizedStartedAtMs = 999L)))
    }

    @Test fun reviewedActiveDriveStillCannotBeDeleted() {
        rejected("OWNER_UNKNOWN", listOf(reviewed().copy(sessionStatus = "ACTIVE")))
    }

    @Test fun reviewedStoppingDriveStillCannotBeDeleted() {
        rejected("OWNER_UNKNOWN", listOf(reviewed().copy(sessionStatus = "STOPPING")))
    }

    @Test fun reviewedProofWithoutSessionCannotAuthorizeDeletion() {
        rejected("OWNER_UNKNOWN", listOf(reviewed().copy(sessionStartedAtMs = null)))
    }

    @Test fun reviewedProofWithoutFinalizedRowCannotAuthorizeDeletion() {
        rejected("OWNER_UNKNOWN", listOf(reviewed().copy(finalizedStartedAtMs = null)))
    }

    @Test fun corruptRuntimeCannotBeBypassedUsingAReview() {
        rejected("OWNER_UNKNOWN", listOf(reviewed().copy(runtime = DriveRuntimeRead.Corrupt("bad"))))
    }

    @Test fun unavailableRuntimeCannotBeBypassedUsingAReview() {
        rejected("RUNTIME_UNAVAILABLE", listOf(reviewed().copy(runtime = DriveRuntimeRead.Unavailable("retry"))))
    }

    @Test fun reviewCannotOverrideAnExistingKnownOwner() {
        rejected("OWNER_UNKNOWN", listOf(record().copy(reviewedOwnership = DriveDeletionPlanner.ReviewedOwnership("other-account", 1_000L, 1_000L))))
    }

    @Test fun reviewCannotRepairAnUnknownValidRuntimeOwner() {
        rejected("OWNER_UNKNOWN", listOf(record(owner = null).copy(reviewedOwnership = DriveDeletionPlanner.ReviewedOwnership("current-account", 1_000L, 1_000L))))
    }

    @Test fun practiceOnlyDoesNotUseReviewToSelectSavedLegacyRows() {
        assertEquals(emptyList<String>(), DriveDeletionPlanner.ownedIds("current-account", listOf(reviewed()), false))
    }

    @Test fun blankReviewedOwnerIsRejected() {
        rejected("OWNER_UNKNOWN", listOf(reviewed("")))
    }

    @Test fun reviewedProofDoesNotAuthorizeASecondUnreviewedId() {
        rejected("OWNER_UNKNOWN", listOf(reviewed(), DriveDeletionPlanner.Record("unreviewed", DriveRuntimeRead.Missing)))
    }
}
