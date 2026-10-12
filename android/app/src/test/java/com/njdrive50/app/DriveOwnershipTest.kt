package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.fail
import org.junit.Test

class DriveOwnershipTest {

    private val runtime = DriveRuntimeState(
        driveId = "drive-1",
        startedAtMs = 1_000L,
        lastHeartbeatAtMs = 9_000L,
        ownerUserId = "owner-A"
    )

    private fun assertRejected(
        expectedCode: String,
        userId: String?,
        read: DriveRuntimeRead,
        expectedStartedAtMs: Long? = 1_000L
    ) {
        try {
            DriveOwnership.requireOwnedRuntime(
                driveId = "drive-1",
                userId = userId,
                read = read,
                expectedStartedAtMs = expectedStartedAtMs
            )

            fail("Expected native drive access to be rejected.")
        } catch (error: DriveOwnership.AccessException) {
            assertEquals(expectedCode, error.code)

            val message = error.message.orEmpty()
            assertFalse(message.contains("owner-A"))
            assertFalse(message.contains("owner-B"))
        }
    }

    @Test
    fun matchingAccountReceivesTheExistingRuntimeState() {
        val result = DriveOwnership.requireOwnedRuntime(
            driveId = "drive-1",
            userId = "owner-A",
            read = DriveRuntimeRead.Valid(runtime),
            expectedStartedAtMs = 1_000L
        )

        assertSame(runtime, result)
    }

    @Test
    fun signedOutBlankAndDifferentAccountsCannotAccessOwnedDrive() {
        val read = DriveRuntimeRead.Valid(runtime)

        assertRejected("AUTH_REQUIRED", null, read)
        assertRejected("AUTH_REQUIRED", " ", read)
        assertRejected("OWNER_MISMATCH", "owner-B", read)
    }

    @Test
    fun unknownOrUnreadableMetadataCannotProveOwnership() {
        assertRejected(
            "OWNER_UNKNOWN",
            "owner-A",
            DriveRuntimeRead.Missing
        )

        assertRejected(
            "OWNER_UNKNOWN",
            "owner-A",
            DriveRuntimeRead.Valid(
                runtime.copy(ownerUserId = null)
            )
        )

        assertRejected(
            "RUNTIME_INVALID",
            "owner-A",
            DriveRuntimeRead.Corrupt("Invalid record.")
        )

        assertRejected(
            "RUNTIME_UNAVAILABLE",
            "owner-A",
            DriveRuntimeRead.Unavailable("Unavailable storage.")
        )
    }

    @Test
    fun matchingOwnerCannotAuthorizeMetadataForAnotherSession() {
        assertRejected(
            "RUNTIME_INVALID",
            "owner-A",
            DriveRuntimeRead.Valid(
                runtime.copy(driveId = "drive-2")
            )
        )

        assertRejected(
            "RUNTIME_INVALID",
            "owner-A",
            DriveRuntimeRead.Valid(runtime),
            expectedStartedAtMs = 2_000L
        )
    }
}