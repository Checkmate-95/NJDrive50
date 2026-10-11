package com.njdrive50.app

import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CompletableDeferred

/**
 * Connects plugin requests to commands processed by DriveTrackingService.
 *
 * Both run in the same application process. Room remains the durable
 * source for recorded data; this bridge only carries command replies.
 *
 * Losing a reply or timing out does not prove that a command failed.
 * The plugin/UI must reconcile native state rather than save a separate
 * JavaScript drive as a fallback.
 */
internal object DriveCommandBridge {

    enum class State {
        ACTIVE,
        PAUSED,
        FINALIZED,
        NONE
    }

    sealed class Outcome {

        data class Completed(
            val driveId: String?,
            val state: State
        ) : Outcome()

        data class Failed(
            val code: String,
            val message: String
        ) : Outcome()
    }

    class Request internal constructor(
        val requestId: String,
        val reply: CompletableDeferred<Outcome>
    )

    private val pending =
        ConcurrentHashMap<String, CompletableDeferred<Outcome>>()

    fun createRequest(): Request {
        val requestId = UUID.randomUUID().toString()
        val reply = CompletableDeferred<Outcome>()

        pending[requestId] = reply

        return Request(requestId, reply)
    }

    /**
     * Removes the pending request before completing it, so duplicate
     * replies cannot resolve the same plugin request twice.
     *
     * Internal service commands have no request ID and need no reply.
     */
    fun complete(
        requestId: String?,
        outcome: Outcome
    ): Boolean {
        if (requestId == null) return false

        val reply = pending.remove(requestId) ?: return false
        return reply.complete(outcome)
    }

    fun succeed(
        requestId: String?,
        driveId: String?,
        state: State
    ): Boolean {
        return complete(
            requestId,
            Outcome.Completed(driveId, state)
        )
    }

    fun fail(
        requestId: String?,
        code: String,
        message: String
    ): Boolean {
        return complete(
            requestId,
            Outcome.Failed(code, message)
        )
    }

    /**
     * Called when the requesting plugin no longer waits for this reply.
     *
     * This cancels only the reply. It does not cancel a queued or running
     * service command and does not stop recording.
     */
    fun abandon(requestId: String) {
        pending.remove(requestId)?.cancel()
    }
}