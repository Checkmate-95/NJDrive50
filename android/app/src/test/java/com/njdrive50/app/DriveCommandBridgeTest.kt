package com.njdrive50.app

import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveCommandBridgeTest {

    private fun awaitReply(
        request: DriveCommandBridge.Request
    ): DriveCommandBridge.Outcome = runBlocking {
        withTimeout(2_000L) {
            request.reply.await()
        }
    }

    @Test
    fun successfulReplyCarriesDriveIdAndState() {
        val request = DriveCommandBridge.createRequest()

        try {
            assertTrue(
                DriveCommandBridge.succeed(
                    request.requestId,
                    "drive-one",
                    DriveCommandBridge.State.ACTIVE
                )
            )

            assertEquals(
                DriveCommandBridge.Outcome.Completed(
                    "drive-one",
                    DriveCommandBridge.State.ACTIVE
                ),
                awaitReply(request)
            )
        } finally {
            DriveCommandBridge.abandon(request.requestId)
        }
    }

    @Test
    fun failureReplyCarriesCodeAndMessage() {
        val request = DriveCommandBridge.createRequest()

        try {
            assertTrue(
                DriveCommandBridge.fail(
                    request.requestId,
                    "ANOTHER_DRIVE_ACTIVE",
                    "Another drive is active."
                )
            )

            assertEquals(
                DriveCommandBridge.Outcome.Failed(
                    "ANOTHER_DRIVE_ACTIVE",
                    "Another drive is active."
                ),
                awaitReply(request)
            )
        } finally {
            DriveCommandBridge.abandon(request.requestId)
        }
    }

    @Test
    fun duplicateReplyCannotReplaceTheFirstReply() {
        val request = DriveCommandBridge.createRequest()

        try {
            val first = DriveCommandBridge.Outcome.Completed(
                "drive-one",
                DriveCommandBridge.State.PAUSED
            )

            assertTrue(
                DriveCommandBridge.complete(request.requestId, first)
            )

            assertFalse(
                DriveCommandBridge.fail(
                    request.requestId,
                    "LATE_FAILURE",
                    "This reply must be ignored."
                )
            )

            assertEquals(first, awaitReply(request))
        } finally {
            DriveCommandBridge.abandon(request.requestId)
        }
    }

    @Test
    fun replyAfterAbandonIsIgnored() {
        val request = DriveCommandBridge.createRequest()

        DriveCommandBridge.abandon(request.requestId)

        assertTrue(request.reply.isCancelled)

        assertFalse(
            DriveCommandBridge.succeed(
                request.requestId,
                "drive-one",
                DriveCommandBridge.State.FINALIZED
            )
        )

        // Repeated cleanup is harmless.
        DriveCommandBridge.abandon(request.requestId)
    }

    @Test
    fun nullAndUnknownRequestIdsDoNotCompleteAnotherRequest() {
        val request = DriveCommandBridge.createRequest()

        try {
            val outcome = DriveCommandBridge.Outcome.Completed(
                "drive-one",
                DriveCommandBridge.State.ACTIVE
            )

            assertFalse(DriveCommandBridge.complete(null, outcome))

            assertFalse(
                DriveCommandBridge.complete(
                    "unknown-${request.requestId}",
                    outcome
                )
            )

            assertFalse(request.reply.isCompleted)
        } finally {
            DriveCommandBridge.abandon(request.requestId)
        }
    }

    @Test
    fun independentRequestsKeepTheirOwnReplies() {
        val first = DriveCommandBridge.createRequest()
        val second = DriveCommandBridge.createRequest()

        try {
            assertNotEquals(first.requestId, second.requestId)

            assertTrue(
                DriveCommandBridge.succeed(
                    second.requestId,
                    "drive-two",
                    DriveCommandBridge.State.FINALIZED
                )
            )

            assertFalse(first.reply.isCompleted)

            assertTrue(
                DriveCommandBridge.succeed(
                    first.requestId,
                    "drive-one",
                    DriveCommandBridge.State.ACTIVE
                )
            )

            assertEquals(
                DriveCommandBridge.Outcome.Completed(
                    "drive-one",
                    DriveCommandBridge.State.ACTIVE
                ),
                awaitReply(first)
            )

            assertEquals(
                DriveCommandBridge.Outcome.Completed(
                    "drive-two",
                    DriveCommandBridge.State.FINALIZED
                ),
                awaitReply(second)
            )
        } finally {
            DriveCommandBridge.abandon(first.requestId)
            DriveCommandBridge.abandon(second.requestId)
        }
    }

    @Test
    fun concurrentRepliesHaveExactlyOneWinner() {
        val request = DriveCommandBridge.createRequest()
        val executor = Executors.newFixedThreadPool(4)
        val start = CountDownLatch(1)

        try {
            val attempts = (0 until 32).map { index ->
                executor.submit<Boolean> {
                    check(start.await(5, TimeUnit.SECONDS)) {
                        "Completion start signal timed out."
                    }

                    DriveCommandBridge.complete(
                        request.requestId,
                        DriveCommandBridge.Outcome.Completed(
                            "reply-$index",
                            DriveCommandBridge.State.ACTIVE
                        )
                    )
                }
            }

            start.countDown()

            val accepted = attempts.map {
                it.get(5, TimeUnit.SECONDS)
            }

            assertEquals(1, accepted.count { it })

            val winner = accepted.indexOfFirst { it }

            assertEquals(
                DriveCommandBridge.Outcome.Completed(
                    "reply-$winner",
                    DriveCommandBridge.State.ACTIVE
                ),
                awaitReply(request)
            )
        } finally {
            start.countDown()
            executor.shutdownNow()
            DriveCommandBridge.abandon(request.requestId)
        }
    }
}