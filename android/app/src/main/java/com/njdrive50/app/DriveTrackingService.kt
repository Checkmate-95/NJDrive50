package com.njdrive50.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.room.withTransaction
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationAvailability
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.njdrive50.app.db.DriveDao
import com.njdrive50.app.db.DriveDatabase
import com.njdrive50.app.db.DriveDistanceTracker
import com.njdrive50.app.db.DriveFinalizer
import com.njdrive50.app.db.DrivePointEntity
import com.njdrive50.app.db.DriveSessionEntity
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import java.util.Locale
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

class DriveTrackingService : Service() {

    companion object {
        const val CHANNEL_ID = "njdrive50_drive_channel"
        const val CHANNEL_NAME = "Drive Recording"
        // Separate from the legacy Capawesome notification ID 1001.
        const val NOTIFICATION_ID = 50050

        const val ACTION_START = "START_DRIVE"
        const val ACTION_STOP = "STOP_DRIVE"
        const val ACTION_PAUSE = "PAUSE_DRIVE"
        const val ACTION_RESUME = "RESUME_DRIVE"
        const val ACTION_SET_ACCOUNT = "SET_DRIVE_ACCOUNT"
        const val ACTION_DELETE_LOCAL_DATA = "DELETE_LOCAL_DRIVE_DATA"

        const val EXTRA_DRIVE_ID = "driveId"
        const val EXTRA_USER_ID = "userId"
        const val EXTRA_ACCOUNT_REVISION = "accountRevision"

        @Volatile private var runningService: DriveTrackingService? = null

        /** Called on Main by the plugin; no Android background service launch. */
        fun deliverAccountContext(userId: String?, revision: String, requestId: String): Boolean {
            val service = runningService ?: return false
            if (service.isDestroying) return false
            service.enqueue(Command.SetAccount(userId), requestId = requestId,
                accountRevision = revision)
            return true
        }
        const val EXTRA_DELETE_DRIVE_LOGS = "deleteDriveLogs"
        const val EXTRA_REQUEST_ID = "requestId"

        const val STALE_SESSION_THRESHOLD_MS =
            DriveRecoveryRules.STALE_THRESHOLD_MS

        private const val MAX_CONSECUTIVE_POINT_FAILURES = 5
        private const val LOCATION_START_TIMEOUT_MS = 15_000L
        private const val WAKE_LOCK_TIMEOUT_MS = 10 * 60 * 1000L
        private const val WAKE_LOCK_TAG = "NJDrive50::DriveTrackingWakeLock"
        private const val TAG = "DriveTrackingService"
        private const val NOTIFICATION_REFRESH_INTERVAL_MS = 5_000L
        private const val PROGRESS_REBUILD_RETRY_INTERVAL_MS = 30_000L

        private const val ERROR_POINT_RETRY =
            "A GPS point could not be saved. Retrying."
        private const val ERROR_STATE_SAVE =
            "Drive state could not be saved. Open NJDrive50."
        private const val ERROR_LIVE_REFRESH =
            "Live mileage needs a refresh."
    }

    private sealed class Command {
        data class Start(
            val driveId: String,
            val userId: String?
        ) : Command()

        data class Stop(
            val driveId: String?,
            val reason: String? = null
        ) : Command()

        data class Pause(val driveId: String) : Command()
        data class Resume(val driveId: String) : Command()
        data class SetAccount(val userId: String?) : Command()
        data class DeleteLocalData(val userId: String, val deleteDriveLogs: Boolean) : Command()
        data class Record(val point: DrivePointEntity) : Command()
        data class Heartbeat(val driveId: String) : Command()
        data class Tick(val driveId: String) : Command()

        object Recover : Command()
        object Idle : Command()
    }

    private data class QueuedCommand(
        val command: Command,
        val startId: Int,
        val requestId: String?,
        val accountRequired: Boolean = false,
        val userId: String? = null,
        val accountRevision: String? = null
    )

    private data class RecoverySnapshot(
        val state: DriveRuntimeState?,
        val decision: RecoveryDecision
    )

    private class ServiceCommandException(
        val code: String,
        message: String
    ) : Exception(message)

    private val job = SupervisorJob()
    private val scope = CoroutineScope(Dispatchers.Main.immediate + job)
    private val commands = Channel<QueuedCommand>(Channel.UNLIMITED)

    private lateinit var dao: DriveDao
    private lateinit var runtimeStore: DriveRuntimeStore
    private lateinit var fusedClient: FusedLocationProviderClient
    private lateinit var locationRequest: LocationRequest

    private var locationCallback: LocationCallback? = null
    private var locationGeneration = 0L
    private var heartbeatJob: Job? = null
    private var liveTickJob: Job? = null
    private var tickQueued = false
    private var wakeLock: PowerManager.WakeLock? = null
    private var lastNotificationAtElapsedMs: Long? = null

    private lateinit var accountStore: DriveAccountContextStore
    private var executingAccountRevision: String? = null
    private var activeDriveId: String? = null
    private var runtimeState: DriveRuntimeState? = null
    private var multipleSessionsHeld = false
    private var isPaused = false
    private var isStopping = false
    private var isDestroying = false
    private var recoveryBlocked = false
    private var lastError: String? = null
    private var lastErrorCode: String? = null
    private var consecutivePointFailures = 0

    // Last observed Room count. Invalidate before session mutations.
    private var unfinishedSessionCount: Int? = null

    // Evidence for this location subscription, not reconstructed from Room.
    private var lastFixArrivalElapsedMs: Long? = null
    private val gpsHealth = DriveGpsHealth()

    private var distanceTracker = DriveDistanceTracker()
    private var lightingPoint: DrivePointEntity? = null
    private var storedPointCount = 0
    private var lastStoredPointAtMs: Long? = null
    private var progressNeedsReload = false
    private var lastProgressRebuildAttemptElapsedMs: Long? = null
    private var startAttempt: DriveStartAttempt? = null

    private var latestStartId = 0
    private var processingStartId = 0
    private var inFlightRequestId: String? = null
    private var lastHeartbeatAttemptElapsedMs: Long? = null

    private var sessionStartedAtMs: Long? = null
    private var sessionElapsedAtAnchorMs = 0L
    private var sessionElapsedAnchorMs = 0L

    private var activeClockAtAnchorMs = 0L
    private var activeClockAnchorElapsedMs = 0L
    private var activeClockRunning = false

    override fun onCreate() {
        super.onCreate()

        dao = DriveDatabase.getInstance(applicationContext).driveDao()
        runtimeStore = DriveRuntimeStore(applicationContext)
        accountStore = DriveAccountContextStore(applicationContext)
        fusedClient = LocationServices.getFusedLocationProviderClient(
            applicationContext
        )

        createNotificationChannel()
        setupLocationRequest()
        runningService = this

        scope.launch {
            for (queued in commands) {
                processingStartId = queued.startId
                inFlightRequestId = queued.requestId
                executingAccountRevision = queued.accountRevision

                try {
                    enforceAccountBoundary()
                    val outcome: DriveCommandBridge.Outcome? =
                        authorizeAccountCommand(queued) ?: when (val command = queued.command) {
                            is Command.Start -> startDriveInternal(
                                command.driveId,
                                command.userId
                            )

                            is Command.Stop -> stopDriveInternal(
                                command.driveId,
                                command.reason
                            )

                            is Command.Pause ->
                                pauseDriveInternal(command.driveId)

                            is Command.Resume ->
                                resumeDriveInternal(command.driveId)

                            is Command.SetAccount ->
                                setAccountInternal(command.userId, queued.accountRevision)

                            is Command.DeleteLocalData ->
                                deleteLocalDataInternal(command.userId, command.deleteDriveLogs)

                            is Command.Record -> {
                                recordPointInternal(command.point)
                                null
                            }

                            is Command.Heartbeat -> {
                                heartbeatInternal(command.driveId)
                                null
                            }

                            is Command.Tick -> {
                                tickInternal(command.driveId)
                                null
                            }

                            Command.Recover -> {
                                recoverSession()
                                null
                            }

                            Command.Idle -> {
                                if (
                                    activeDriveId == null &&
                                    !multipleSessionsHeld
                                ) {
                                    finishService()
                                }
                                null
                            }
                        }

                    if (outcome != null) {
                        DriveCommandBridge.complete(
                            queued.requestId,
                            outcome
                        )
                    }
                } catch (cancelled: CancellationException) {
                    DriveCommandBridge.fail(
                        queued.requestId,
                        "COMMAND_OUTCOME_UNKNOWN",
                        "Service interrupted. Check native drive state."
                    )
                    throw cancelled
                } catch (error: Exception) {
                    val code = if (error is ServiceCommandException) {
                        error.code
                    } else {
                        "COMMAND_OUTCOME_UNKNOWN"
                    }

                    val message = if (error is ServiceCommandException) {
                        error.message ?: "Recording needs attention."
                    } else {
                        "Command did not complete normally. Check native drive state."
                    }

                    try {
                        handleCommandFailure(queued.command, error)
                    } finally {
                        DriveCommandBridge.fail(
                            queued.requestId,
                            code,
                            message
                        )
                    }
                } finally {
                    if (queued.command is Command.Tick) {
                        tickQueued = false
                    }
                    if (inFlightRequestId == queued.requestId) {
                        inFlightRequestId = null
                    }
                }
            }
        }
    }

    override fun onStartCommand(
        intent: Intent?,
        flags: Int,
        startId: Int
    ): Int {
        latestStartId = startId

        if (intent == null) {
            if (!promoteToForeground()) {
                stopSelfResult(startId)
                return START_NOT_STICKY
            }

            enqueue(Command.Recover, startId)
            return START_STICKY
        }

        val requestId = intent.getStringExtra(EXTRA_REQUEST_ID)
            ?.takeIf { it.isNotBlank() }
        val driveId = intent.getStringExtra(EXTRA_DRIVE_ID)
            ?.takeIf { it.isNotBlank() }
        val userId = intent.getStringExtra(EXTRA_USER_ID)
            ?.takeIf { it.isNotBlank() }

        val accountRevision = intent.getStringExtra(EXTRA_ACCOUNT_REVISION)

        when (intent.action) {
            ACTION_START -> {
                if (!promoteToForeground()) {
                    DriveCommandBridge.fail(
                        requestId,
                        "FOREGROUND_START_FAILED",
                        "Android did not allow the recording service to start."
                    )
                    if (activeDriveId == null) stopSelfResult(startId)
                    return START_NOT_STICKY
                }

                if (driveId == null) {
                    DriveCommandBridge.fail(
                        requestId,
                        "INVALID_ARGUMENT",
                        "driveId is required."
                    )
                    enqueue(Command.Idle, startId)
                } else {
                    enqueue(
                        Command.Start(
                            driveId,
                            userId
                        ),
                        startId,
                        requestId,
                        accountRequired = true,
                        userId = userId, accountRevision = accountRevision
                    )
                }
            }

            ACTION_STOP -> {
                if (requestId != null && driveId == null) {
                    DriveCommandBridge.fail(
                        requestId,
                        "INVALID_ARGUMENT",
                        "driveId is required."
                    )
                    enqueue(Command.Idle, startId)
                } else {
                    enqueue(
                        Command.Stop(driveId), startId, requestId,
                        accountRequired = requestId != null,
                        userId = userId, accountRevision = accountRevision
                    )
                }
            }

            ACTION_PAUSE -> {
                if (driveId == null) {
                    DriveCommandBridge.fail(
                        requestId,
                        "INVALID_ARGUMENT",
                        "driveId is required."
                    )
                    enqueue(Command.Idle, startId)
                } else {
                    enqueue(
                        Command.Pause(driveId), startId, requestId,
                        accountRequired = true,
                        userId = userId, accountRevision = accountRevision
                    )
                }
            }

            ACTION_RESUME -> {
                if (driveId == null) {
                    DriveCommandBridge.fail(
                        requestId,
                        "INVALID_ARGUMENT",
                        "driveId is required."
                    )
                    enqueue(Command.Idle, startId)
                } else {
                    enqueue(
                        Command.Resume(driveId), startId, requestId,
                        accountRequired = true,
                        userId = userId, accountRevision = accountRevision
                    )
                }
            }

            ACTION_DELETE_LOCAL_DATA -> {
                if (userId == null) {
                    DriveCommandBridge.fail(requestId, "AUTH_REQUIRED", "Sign in before deleting native drive data.")
                    enqueue(Command.Idle, startId)
                } else {
                    enqueue(
                        Command.DeleteLocalData(
                            userId, intent.getBooleanExtra(EXTRA_DELETE_DRIVE_LOGS, true)
                        ), startId, requestId, accountRequired = true, userId = userId,
                        accountRevision = accountRevision
                    )
                }
            }

            ACTION_SET_ACCOUNT -> {
                enqueue(Command.SetAccount(userId), startId, requestId, accountRevision = accountRevision)
            }

            else -> {
                DriveCommandBridge.fail(
                    requestId,
                    "INVALID_ACTION",
                    "Unknown recording command."
                )
                enqueue(Command.Idle, startId)
            }
        }

        return START_STICKY
    }

    private fun enqueue(
        command: Command,
        startId: Int = latestStartId,
        requestId: String? = null,
        accountRequired: Boolean = false,
        userId: String? = null,
        accountRevision: String? = null
    ) {
        if (isDestroying) {
            DriveCommandBridge.fail(
                requestId,
                "SERVICE_UNAVAILABLE",
                "Recording service is shutting down."
            )
            return
        }

        if (
            commands.trySend(
                QueuedCommand(command, startId, requestId, accountRequired, userId, accountRevision)
            ).isFailure
        ) {
            Log.e(TAG, "Could not queue service command.")
            DriveCommandBridge.fail(
                requestId,
                "SERVICE_UNAVAILABLE",
                "Recording command could not be queued."
            )
        }
    }

    /** Mutations share the recording queue; Room and preferences need separate commits. */
    private suspend fun deleteLocalDataInternal(
        userId: String,
        deleteDriveLogs: Boolean
    ): DriveCommandBridge.Outcome {
        val outcome = try {
            if (activeDriveId != null &&
                (runtimeState?.ownerUserId.isNullOrBlank() || runtimeState?.ownerUserId == userId)
            ) {
                throw ServiceCommandException(
                    "DRIVE_STILL_ACTIVE", "Stop your unfinished drive before deleting data."
                )
            }
            withContext(Dispatchers.IO) {
                val database = DriveDatabase.getInstance(applicationContext)
                val reviewStore = ReviewedDriveOwnershipStore(applicationContext)
                val reviewedOwnership = if (deleteDriveLogs) reviewStore.read() else emptyMap()
                val ownedIds = database.withTransaction {
                    // Include Room-only rows: missing metadata must not hide retained GPS evidence.
                    val roomIds = if (deleteDriveLogs) dao.getAllDriveIdsForDeletion() else emptyList()
                    val candidateIds = (runtimeStore.listDriveIds() + roomIds).distinct().sorted()
                    val records = candidateIds.map { driveId ->
                        val session = dao.getSession(driveId)
                        val finalized = dao.getFinalizedDrive(driveId)
                        DriveDeletionPlanner.Record(
                            driveId = driveId,
                            runtime = runtimeStore.readSafely(driveId),
                            sessionStartedAtMs = session?.startedAtMs,
                            finalizedStartedAtMs = finalized?.startedAtMs,
                            sessionStatus = session?.status,
                            reviewedOwnership = reviewedOwnership[driveId]
                        )
                    }
                    // Debug-only, read-only inventory. Never log owners or GPS coordinates.
                    if ((applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
                        Log.d(TAG, "Deletion inventory: candidates=${records.size} roomIds=${roomIds.size}")
                        for (record in records) {
                            val metadataIssue = when (val read = record.runtime) {
                                DriveRuntimeRead.Missing -> "MISSING"
                                is DriveRuntimeRead.Corrupt -> "CORRUPT"
                                is DriveRuntimeRead.Unavailable -> "UNAVAILABLE"
                                is DriveRuntimeRead.Valid -> when {
                                    read.state.driveId != record.driveId -> "ID_MISMATCH"
                                    read.state.ownerUserId.isNullOrBlank() -> "OWNER_MISSING"
                                    else -> null
                                }
                            }
                            if (metadataIssue != null) {
                                Log.w(TAG, "Deletion ownership review: driveId=${record.driveId} " +
                                    "metadata=$metadataIssue roomPresent=${record.driveId in roomIds} " +
                                    "sessionStart=${record.sessionStartedAtMs} " +
                                    "finalizedStart=${record.finalizedStartedAtMs} status=${record.sessionStatus}")
                            }
                        }
                    }
                    // Finish all ownership checks before the first destructive statement.
                    val ids = DriveDeletionPlanner.ownedIds(
                        userId, records, requireKnownOwners = deleteDriveLogs
                    )
                    accountStore.requireCurrent(userId, executingAccountRevision ?: "")
                    if (deleteDriveLogs) {
                        for (driveId in ids) {
                            dao.deletePointsForDrive(driveId)
                            dao.deleteFinalizedDrive(driveId)
                            dao.deleteSession(driveId)
                        }
                        // A detected account transition rolls the Room transaction back.
                        accountStore.requireCurrent(userId, executingAccountRevision ?: "")
                    }
                    ids
                }
                if (deleteDriveLogs) {
                    // Room and preferences cannot commit atomically. Keep metadata until
                    // Room commits so a failure or interruption remains retryable.
                    accountStore.requireCurrent(userId, executingAccountRevision ?: "")
                    for (driveId in ownedIds) runtimeStore.delete(driveId)
                    // Remove this account's review proofs only once their Room rows are gone.
                    // Also finishes cleanup after an earlier post-commit write failure.
                    val retainedIds = dao.getAllDriveIdsForDeletion().toSet()
                    val completedReviewIds = reviewedOwnership.filter { (id, proof) ->
                        proof.ownerUserId == userId && id !in retainedIds
                    }.keys
                    accountStore.requireCurrent(userId, executingAccountRevision ?: "")
                    reviewStore.remove(completedReviewIds)
                }
            }
            unfinishedSessionCount = null
            completed(null, DriveCommandBridge.State.NONE)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: ServiceCommandException) {
            failed(error.code, error.message ?: "Local drive deletion failed.")
        } catch (error: DriveOwnership.AccessException) {
            failed(error.code, error.message ?: "Local drive ownership could not be checked.")
        } catch (error: Exception) {
            Log.e(TAG, "Account drive deletion failed.", error)
            failed("DELETE_FAILED", "Local drive data could not be deleted. Try again.")
        }
        if (activeDriveId == null && !multipleSessionsHeld) finishService()
        else publishLiveStats()
        return outcome
    }

    private suspend fun enforceAccountBoundary() {
        val driveId = activeDriveId ?: return
        if (isPaused || isStopping || accountStore.recordingAllowed(runtimeState?.ownerUserId)) return
        pauseDriveInternal(driveId)
        if (lastErrorCode != LiveErrorCodes.STATE_SAVE_FAILED) {
            setLiveError(LiveErrorCodes.RECOVERY_REQUIRED,
                "Recording paused after an account change. Open NJDrive50 or use notification Stop.")
        }
        updateNotification()
    }

    private fun recordingAccountFailure(
        ownerUserId: String?, revision: String? = executingAccountRevision
    ): DriveCommandBridge.Outcome.Failed? = try {
        accountStore.requireCurrent(ownerUserId, revision)
        null
    } catch (error: DriveOwnership.AccessException) {
        DriveCommandBridge.Outcome.Failed(error.code, error.message ?: "Native account context changed.")
    }

    /** Updates account context without resuming or finalizing any drive. */
    private suspend fun setAccountInternal(
        userId: String?, revision: String?
    ): DriveCommandBridge.Outcome {
        val current = try { accountStore.current() } catch (error: DriveOwnership.AccessException) {
            return failed(error.code, error.message ?: "Account context is unavailable.")
        }
        if (current.userId != userId || current.revision != revision) {
            return failed("ACCOUNT_CONTEXT_CHANGED", "A newer account transition replaced this request.")
        }

        val currentId = activeDriveId
        if (currentId != null) {
            val owner = runtimeState?.ownerUserId
            if (userId == null || owner.isNullOrBlank() || owner != userId) {
                val outcome = pauseDriveInternal(currentId)
                if (outcome is DriveCommandBridge.Outcome.Failed) return outcome
                setLiveError(
                    LiveErrorCodes.RECOVERY_REQUIRED,
                    "Recording paused after an account change. Sign in to its account or use notification Stop."
                )
                updateNotification()
                return completed(currentId, DriveCommandBridge.State.PAUSED)
            }
            return completed(
                currentId,
                if (isPaused) DriveCommandBridge.State.PAUSED
                else DriveCommandBridge.State.ACTIVE
            )
        }

        // Process-local state may be empty after a restart. Persist pauses
        // for other accounts before acknowledging the account transition.
        // Unreadable metadata remains untouched and requires recovery.
        withContext(Dispatchers.IO) {
            for (session in dao.getActiveSessions()) {
                val state = (runtimeStore.readSafely(session.driveId)
                    as? DriveRuntimeRead.Valid)?.state ?: continue
                if (state.startedAtMs != session.startedAtMs) continue
                if (
                    userId != null && !state.ownerUserId.isNullOrBlank() &&
                    state.ownerUserId == userId
                ) continue

                val now = maxOf(
                    System.currentTimeMillis(), state.startedAtMs,
                    state.lastHeartbeatAtMs,
                    state.pausedAtMs ?: state.startedAtMs,
                    state.completedPauses.lastOrNull()?.endedAtMs
                        ?: state.startedAtMs
                )
                runtimeStore.save(state.copy(
                    pausedAtMs = state.pausedAtMs ?: state.lastHeartbeatAtMs,
                    lastHeartbeatAtMs = now
                ))
            }
        }
        if (!multipleSessionsHeld) finishService()
        return completed(null, DriveCommandBridge.State.NONE)
    }

    /** Account rejections are outcomes, not recording failures. */
    private suspend fun authorizeAccountCommand(
        queued: QueuedCommand
    ): DriveCommandBridge.Outcome? {
        if (!queued.accountRequired) return null
        try {
            // Missing revisions are rejected too; an old Intent cannot establish
            // a new account boundary after this service has been recreated.
            accountStore.requireCurrent(queued.userId, queued.accountRevision ?: "")
        } catch (error: DriveOwnership.AccessException) {
            if (activeDriveId == null && !multipleSessionsHeld) finishService()
            return failed(error.code, error.message ?: "Native account context changed.")
        }

        val driveId = when (val command = queued.command) {
            is Command.Start -> command.driveId
            is Command.Stop -> command.driveId
            is Command.Pause -> command.driveId
            is Command.Resume -> command.driveId
            else -> return null
        }

        val rejection = if (queued.userId.isNullOrBlank()) {
            failed("AUTH_REQUIRED", "Sign in before changing a native drive.")
        } else if (driveId == null) {
            failed("INVALID_ARGUMENT", "driveId is required.")
        } else {
            try {
                withContext(Dispatchers.IO) {
                    val session = dao.getSession(driveId)
                    val finalized = dao.getFinalizedDrive(driveId)
                    val read = runtimeStore.readSafely(driveId)

                    if (
                        queued.command is Command.Start &&
                        session == null && finalized == null &&
                        read == DriveRuntimeRead.Missing
                    ) {
                        // A new session may receive this account's ownership.
                        // Existing drives never acquire ownership from a caller.
                        if (dao.getActiveSessions().any { it.driveId != driveId }) {
                            failed(
                                "ANOTHER_DRIVE_ACTIVE",
                                "Resolve the unfinished drive before starting another."
                            )
                        } else {
                            null
                        }
                    } else if (session == null && finalized == null) {
                        failed("DRIVE_NOT_FOUND", "No native drive record was found.")
                    } else {
                        DriveOwnership.requireOwnedRuntime(
                            driveId, queued.userId, read,
                            expectedStartedAtMs = session?.startedAtMs
                        )
                        null
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: DriveOwnership.AccessException) {
                failed(error.code, error.message ?: "Drive access was denied.")
            } catch (error: Exception) {
                Log.e(TAG, "Command ownership check failed.", error)
                failed("READ_FAILED", "Native drive ownership could not be checked.")
            }
        }

        var finalRejection = rejection ?: try {
            accountStore.requireCurrent(queued.userId, queued.accountRevision ?: "")
            null
        } catch (error: DriveOwnership.AccessException) {
            failed(error.code, error.message ?: "Native account context changed.")
        }
        // A fresh Start already promoted this service to foreground. If an
        // ownerless unfinished row blocks it, retain a Stop action instead of
        // removing the only available way to resolve that row. No drive is
        // selected, resumed, finalized, or assigned to the requesting account.
        if (
            finalRejection is DriveCommandBridge.Outcome.Failed &&
            finalRejection.code == "ANOTHER_DRIVE_ACTIVE" &&
            queued.command is Command.Start && activeDriveId == null
        ) {
            try {
                if (retainOwnershipReviewNotification(queued)) {
                    finalRejection = failed(
                        "OWNERSHIP_REVIEW_REQUIRED",
                        "Unfinished drive ownership needs review. Use Stop All Unfinished in the notification. Saved records will be retained."
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: DriveOwnership.AccessException) {
                finalRejection = failed(error.code, error.message ?: "Drive ownership could not be checked.")
            } catch (error: Exception) {
                Log.e(TAG, "Unfinished ownership review failed.", error)
                finalRejection = failed("READ_FAILED", "Unfinished drives could not be checked. Try again.")
            }
        }
        if (finalRejection != null && activeDriveId == null && !multipleSessionsHeld) {
            finishService()
        }
        return finalRejection
    }

    private suspend fun retainOwnershipReviewNotification(queued: QueuedCommand): Boolean {
        val sessions = readUnfinishedSessions()
        if (sessions.isEmpty()) return false
        val requiresReview = withContext(Dispatchers.IO) {
            // Read every record before choosing an action. An unavailable
            // preferences store remains a read failure, not proof of no owner.
            sessions.map { session ->
                DriveOwnership.requiresOwnershipReview(
                    session.driveId, session.startedAtMs,
                    runtimeStore.readSafely(session.driveId)
                )
            }.any { it }
        }
        if (!requiresReview) return false
        accountStore.requireCurrent(queued.userId, queued.accountRevision ?: "")
        // This flag represents an unbound group, including one unknown row.
        // The existing device notification action explicitly stops all held
        // unfinished sessions; it never transfers their account ownership.
        multipleSessionsHeld = true
        holdForRecovery(
            "Unfinished drive ownership needs review. Use Stop All Unfinished. Saved records will be kept."
        )
        return true
    }

    private fun completed(
        driveId: String?,
        state: DriveCommandBridge.State
    ): DriveCommandBridge.Outcome =
        DriveCommandBridge.Outcome.Completed(driveId, state)

    private fun failed(
        code: String,
        message: String
    ): DriveCommandBridge.Outcome =
        DriveCommandBridge.Outcome.Failed(code, message)

    private fun setLiveError(code: String, message: String) {
        lastErrorCode = code
        lastError = message
    }

    private fun clearLiveError() {
        lastErrorCode = null
        lastError = null
    }

    /**
     * Called by the command consumer. Publish only observed counts.
     * A failed query leaves the count unknown.
     */
    private suspend fun readUnfinishedSessions(): List<DriveSessionEntity> {
        unfinishedSessionCount = null
        val sessions = withContext(Dispatchers.IO) {
            dao.getActiveSessions()
        }
        unfinishedSessionCount = sessions.size
        return sessions
    }

    private fun hasLocationPermission(): Boolean {
        val fine = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        val coarse = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        return fine || coarse
    }

    private suspend fun handleCommandFailure(
        command: Command,
        error: Exception
    ) {
        Log.e(
            TAG,
            "Service command failed: ${command.javaClass.simpleName}",
            error
        )

        isStopping = false
        val driveId = activeDriveId
        val liveCode = when (
            (error as? ServiceCommandException)?.code
        ) {
            "PERMISSION_DENIED" -> LiveErrorCodes.PERMISSION_MISSING
            "LOCATION_START_FAILED",
            "LOCATION_START_TIMEOUT" -> LiveErrorCodes.NO_LOCATION_UPDATES
            else -> LiveErrorCodes.OTHER
        }

        if (driveId != null) {
            try {
                pauseDriveInternal(driveId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (pauseError: Exception) {
                Log.e(TAG, "Pause after command failure failed.", pauseError)
                holdForRecovery(
                    "Recording needs attention. Open NJDrive50.",
                    liveCode
                )
            }

            // Keep a more specific pause-persistence failure visible.
            if (lastErrorCode != LiveErrorCodes.STATE_SAVE_FAILED) {
                setLiveError(
                    liveCode,
                    if (liveCode == LiveErrorCodes.PERMISSION_MISSING) {
                        "Location permission is missing."
                    } else {
                        "Recording needs attention. Open NJDrive50."
                    }
                )
            }
            updateNotification()
            return
        }

        try {
            val unfinished = readUnfinishedSessions()

            if (unfinished.isEmpty()) {
                finishService()
            } else {
                if (unfinished.size == 1) {
                    bindSession(unfinished.single())
                } else {
                    multipleSessionsHeld = true
                }

                if (promoteToForeground()) {
                    holdForRecovery(
                        "Unfinished recording needs attention. Use Stop."
                    )
                } else {
                    finishService()
                }
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (recoveryError: Exception) {
            Log.e(TAG, "Could not inspect unfinished sessions.", recoveryError)
            finishService()
        }
    }

    private suspend fun startDriveInternal(
        driveId: String, userId: String?
    ): DriveCommandBridge.Outcome {
        startAttempt = null
        var succeeded = false
        var interrupted = false
        try {
            val outcome = startDriveAttempt(driveId, userId)
            succeeded = outcome is DriveCommandBridge.Outcome.Completed
            return outcome
        } catch (cancelled: CancellationException) {
            // Cancellation has an uncertain outcome; preserve evidence for recovery.
            interrupted = true
            throw cancelled
        } finally {
            val attempt = startAttempt
            startAttempt = null
            if (!succeeded && !interrupted && attempt != null) cleanupFailedStart(attempt)
        }
    }

    private suspend fun cleanupFailedStart(attempt: DriveStartAttempt) {
        if (activeDriveId != null && activeDriveId != attempt.driveId) return
        try {
            val removed = withContext(Dispatchers.IO) {
                val database = DriveDatabase.getInstance(applicationContext)
                val discarded = database.withTransaction {
                    val session = dao.getSession(attempt.driveId)
                    if (attempt.mayDiscard(session, dao.getPointCountForDrive(attempt.driveId),
                            dao.getFinalizedDrive(attempt.driveId) != null,
                            runtimeStore.readSafely(attempt.driveId))) {
                        // The existence/evidence checks and Room delete are atomic.
                        dao.deleteSession(attempt.driveId)
                        true
                    } else false
                }
                if (discarded) {
                    try { runtimeStore.delete(attempt.driveId) }
                    catch (cancelled: CancellationException) { throw cancelled }
                    catch (error: Exception) {
                        // Room is gone. Existing orphan reconciliation retries metadata cleanup.
                        Log.w(TAG, "Failed-start metadata cleanup needs a retry.", error)
                    }
                }
                discarded
            }
            if (removed) {
                unfinishedSessionCount = null
                finishService()
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            // Cleanup failure must never conceal the command's original outcome.
            Log.w(TAG, "Failed-start session was retained for recovery.", error)
        }
    }

    private suspend fun startDriveAttempt(
        driveId: String,
        userId: String?
    ): DriveCommandBridge.Outcome {
        val currentId = activeDriveId

        if (currentId != null) {
            if (currentId != driveId) {
                return failed(
                    "ANOTHER_DRIVE_ACTIVE",
                    "Another drive is already active."
                )
            }

            val owner = runtimeState?.ownerUserId
            if (owner != null && owner != userId) {
                return failed(
                    "OWNER_MISMATCH",
                    "This drive belongs to a different or unavailable account."
                )
            }

            if (recoveryBlocked) {
                return failed(
                    "RECOVERY_REQUIRED",
                    "This unfinished drive needs attention."
                )
            }

            if (isPaused) {
                return failed("DRIVE_PAUSED", "This drive is paused. Use Resume.")
            }

            if (locationCallback == null) {
                return failed(
                    "LOCATION_NOT_RUNNING",
                    "Location recording is not running."
                )
            }

            return completed(driveId, DriveCommandBridge.State.ACTIVE)
        }

        reconcileRuntimeRecords()

        val others = readUnfinishedSessions()
            .filter { it.driveId != driveId }

        var anotherUnfinishedSession = false
        for (other in others) {
            val snapshot = recoverySnapshotFor(other)

            if (snapshot.decision == RecoveryDecision.FINALIZE) {
                finalizeSession(other.driveId)
            } else {
                anotherUnfinishedSession = true
            }
        }

        if (anotherUnfinishedSession) {
            val unfinished = readUnfinishedSessions()

            if (unfinished.size == 1) {
                val existing = unfinished.single()
                val snapshot = recoverySnapshotFor(existing)

                bindSession(existing)
                runtimeState = snapshot.state
                initializeActiveClock()
                rebuildProgress()
            } else if (unfinished.isNotEmpty()) {
                multipleSessionsHeld = true
            } else {
                finishService()
                return failed(
                    "RECOVERY_REQUIRED",
                    "Drive state changed. Check native state before starting."
                )
            }

            holdForRecovery(
                "An unfinished drive must be resolved first. Use Stop."
            )
            return failed(
                "ANOTHER_DRIVE_ACTIVE",
                "An unfinished drive must be resolved before starting a new one."
            )
        }

        val permissionGranted = hasLocationPermission()
        if (!permissionGranted) {
            finishService()
            return failed(
                "PERMISSION_DENIED",
                "Location permission is required to start recording."
            )
        }

        unfinishedSessionCount = null

        val loaded = withContext(Dispatchers.IO) {
            DriveDatabase.getInstance(applicationContext).withTransaction {
                val existing = dao.getSession(driveId)
                if (existing != null) {
                    existing to false
                } else {
                    if (dao.getFinalizedDrive(driveId) != null) {
                        throw ServiceCommandException("DRIVE_ALREADY_ENDED", "This drive has already ended.")
                    }
                    val now = System.currentTimeMillis()
                    val created = DriveSessionEntity(
                        driveId = driveId, startedAtMs = now, endedAtMs = null,
                        status = "ACTIVE", startLatitude = null, startLongitude = null,
                        locationPermissionGranted = permissionGranted,
                        createdAtMs = now, updatedAtMs = now
                    )
                    dao.insertSession(created)
                    val saved = checkNotNull(dao.getSession(driveId)) {
                        "Drive session could not be created."
                    }
                    saved to (saved == created)
                }
            }
        }

        val session = loaded.first
        val createdHere = loaded.second
        if (createdHere) startAttempt = DriveStartAttempt(driveId, session.startedAtMs, userId, true)

        if (session.status != "ACTIVE") {
            finishService()
            return failed("DRIVE_ALREADY_ENDED", "This drive has already ended.")
        }

        bindSession(session)
        readUnfinishedSessions()
        rebuildProgress()

        val read = withContext(Dispatchers.IO) {
            runtimeStore.readSafely(driveId)
        }

        when (read) {
            DriveRuntimeRead.Missing -> {
                if (!createdHere) {
                    holdForRecovery(
                        "Saved pause information is missing. Use Stop."
                    )
                    return failed(
                        "RECOVERY_REQUIRED",
                        "Saved pause information is missing."
                    )
                }

                val state = DriveRuntimeState(
                    driveId = driveId,
                    startedAtMs = session.startedAtMs,
                    lastHeartbeatAtMs = maxOf(
                        System.currentTimeMillis(),
                        session.startedAtMs
                    ),
                    ownerUserId = userId,
                    // Setup time is a durable pause until subscription acceptance.
                    pausedAtMs = session.startedAtMs
                )

                runtimeState = state

                if (!saveRuntime(state)) {
                    holdForRecovery(
                        ERROR_STATE_SAVE,
                        LiveErrorCodes.STATE_SAVE_FAILED
                    )
                    return failed(
                        "RUNTIME_SAVE_FAILED",
                        "Start was not completed because drive state could not be saved."
                    )
                }
            }

            is DriveRuntimeRead.Valid -> {
                if (!acceptRuntimeState(session, read.state)) {
                    return failed(
                        "RECOVERY_REQUIRED",
                        "Stored timing needs attention."
                    )
                }

                val owner = read.state.ownerUserId
                if (owner != null && owner != userId) {
                    holdForRecovery(
                        "Drive belongs to a different or unavailable account."
                    )
                    return failed(
                        "OWNER_MISMATCH",
                        "This drive belongs to a different or unavailable account."
                    )
                }
            }

            is DriveRuntimeRead.Corrupt -> {
                holdForRecovery("Saved pause information is invalid. Use Stop.")
                return failed(
                    "RECOVERY_REQUIRED",
                    "Saved pause information is invalid."
                )
            }

            is DriveRuntimeRead.Unavailable -> {
                holdForRecovery(
                    "Saved pause information could not be read. Use Stop."
                )
                return failed(
                    "RUNTIME_UNAVAILABLE",
                    "Saved pause information could not be read."
                )
            }
        }

        initializeActiveClock()

        if (sessionElapsedMs() >= DriveRecoveryRules.MAX_DURATION_MS) {
            stopDriveInternal(driveId, "Native 24-hour session limit reached.")
            return failed(
                "DURATION_LIMIT_REACHED",
                "This drive reached the maximum session duration."
            )
        }

        isPaused = runtimeState?.isPaused == true
        startHeartbeatLoop()
        startLiveTickLoop()

        if (isPaused && !createdHere) {
            updateNotification()
            return failed("DRIVE_PAUSED", "This drive is paused. Use Resume.")
        }

        if (!isPaused) {
            val paused = pauseDriveInternal(driveId)
            if (paused is DriveCommandBridge.Outcome.Failed) return paused
        }
        return resumeDriveInternal(driveId)
    }

    private fun bindSession(session: DriveSessionEntity) {
        stopLiveTickLoop()
        activeDriveId = session.driveId
        sessionStartedAtMs = session.startedAtMs
        runtimeState = null
        multipleSessionsHeld = false
        isPaused = true
        isStopping = false
        recoveryBlocked = false
        clearLiveError()
        consecutivePointFailures = 0
        lastHeartbeatAttemptElapsedMs = null
        lastFixArrivalElapsedMs = null
        gpsHealth.clear()

        distanceTracker = DriveDistanceTracker()
        lightingPoint = null
        storedPointCount = 0
        lastStoredPointAtMs = null
        progressNeedsReload = true
        lastProgressRebuildAttemptElapsedMs = null

        activeClockAtAnchorMs = 0L
        activeClockAnchorElapsedMs = SystemClock.elapsedRealtime()
        activeClockRunning = false

        initializeElapsedClock(session)
        publishLiveStats()
    }

    private suspend fun rebuildProgress(force: Boolean = true): Boolean {
        val driveId = activeDriveId ?: return false
        val nowElapsedMs = SystemClock.elapsedRealtime()
        val lastAttempt = lastProgressRebuildAttemptElapsedMs
        if (!force && lastAttempt != null &&
            nowElapsedMs - lastAttempt < PROGRESS_REBUILD_RETRY_INTERVAL_MS) return false
        lastProgressRebuildAttemptElapsedMs = nowElapsedMs
        try {
            val rebuilt = withContext(Dispatchers.IO) {
                val points = dao.getPointsForDrive(driveId)
                DriveDistanceTracker.replayForDrive(driveId, points) to points.firstOrNull {
                    it.latitude.isFinite() && it.longitude.isFinite() &&
                        it.latitude in -90.0..90.0 && it.longitude in -180.0..180.0
                }
            }
            distanceTracker = rebuilt.first.tracker
            lightingPoint = rebuilt.second
            storedPointCount = rebuilt.first.pointCount
            lastStoredPointAtMs = rebuilt.first.lastPointAtMs
            progressNeedsReload = !rebuilt.first.complete
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            progressNeedsReload = true
            Log.w(TAG, "Live distance rebuild will be retried without stopping recording.", error)
        }
        // Wait after a failed attempt completes, including after a slow DB read.
        lastProgressRebuildAttemptElapsedMs = if (progressNeedsReload) {
            SystemClock.elapsedRealtime()
        } else null
        // Mileage availability is separate from permission/persistence/recovery errors.
        if (lastErrorCode == LiveErrorCodes.LIVE_REFRESH_FAILED) clearLiveError()
        publishLiveStats()
        return !progressNeedsReload
    }

    private suspend fun recordPointInternal(point: DrivePointEntity) {
        if (activeDriveId != point.driveId || isStopping) return
        if (!accountStore.recordingAllowed(runtimeState?.ownerUserId)) return

        try {
            withContext(Dispatchers.IO) {
                dao.insertPoint(point)
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            consecutivePointFailures++
            Log.e(
                TAG,
                "Point write failed ($consecutivePointFailures).",
                error
            )

            if (consecutivePointFailures >= MAX_CONSECUTIVE_POINT_FAILURES) {
                pauseDriveInternal(point.driveId)

                if (lastErrorCode != LiveErrorCodes.STATE_SAVE_FAILED) {
                    setLiveError(
                        LiveErrorCodes.POINT_WRITE_FAILING,
                        "Recording paused: GPS points could not be saved."
                    )
                }
            } else {
                setLiveError(
                    LiveErrorCodes.POINT_WRITE_FAILING,
                    ERROR_POINT_RETRY
                )
            }

            updateNotification()
            return
        }

        // Use the same first valid stored coordinate as the saved classifier.
        if (point.latitude.isFinite() && point.longitude.isFinite() &&
            point.latitude in -90.0..90.0 && point.longitude in -180.0..180.0 &&
            (lightingPoint == null || point.timestampMs < lightingPoint!!.timestampMs)) {
            lightingPoint = point
        }

        // Count and measure only successfully persisted points.
        consecutivePointFailures = 0
        storedPointCount++

        lastStoredPointAtMs = maxOf(
            lastStoredPointAtMs ?: point.timestampMs,
            point.timestampMs
        )

        if (
            lastErrorCode == LiveErrorCodes.POINT_WRITE_FAILING &&
            lastError == ERROR_POINT_RETRY
        ) {
            clearLiveError()
            updateNotification()
        }

        if (!progressNeedsReload && !distanceTracker.needsRebuild) {
            when (distanceTracker.addPoint(point)) {
                DriveDistanceTracker.AddResult.APPLIED -> Unit

                DriveDistanceTracker.AddResult.OUT_OF_ORDER -> {
                    // The point is already in Room. Replay DAO order.
                    progressNeedsReload = true
                }

                DriveDistanceTracker.AddResult.WRONG_DRIVE -> {
                    progressNeedsReload = true
                    Log.e(TAG, "Live tracker rejected a drive binding.")
                }
            }
        }

        if (!distanceTracker.distanceMeters.isFinite() || distanceTracker.distanceMeters < 0.0) {
            progressNeedsReload = true
        }
        if (progressNeedsReload || distanceTracker.needsRebuild) {
            progressNeedsReload = true
            rebuildProgress(force = false)
        }

        publishLiveStats()
    }

    private suspend fun pauseDriveInternal(
        driveId: String
    ): DriveCommandBridge.Outcome {
        if (activeDriveId == null) {
            if (!multipleSessionsHeld) finishService()
            return failed("NO_ACTIVE_DRIVE", "There is no bound drive to pause.")
        }

        if (activeDriveId != driveId) {
            return failed(
                "DRIVE_ID_MISMATCH",
                "The requested drive is not the current drive."
            )
        }

        if (isStopping) {
            return failed("DRIVE_STOPPING", "This drive is being finalized.")
        }

        val wasRecording = activeClockRunning
        freezeActiveClock()
        isPaused = true
        stopLocationUpdates()
        releaseWakeLock()

        val previous = runtimeState
        if (previous == null) {
            holdForRecovery("Pause information is unavailable. Use Stop.")
            return failed(
                "RECOVERY_REQUIRED",
                "Pause information is unavailable."
            )
        }

        val now = runtimeNowMs()
        val next = previous.copy(
            // A rebound session has no running native clock. Exclude the
            // interruption from its last durable heartbeat through resume.
            pausedAtMs = previous.pausedAtMs ?: if (wasRecording) {
                now
            } else {
                previous.lastHeartbeatAtMs
            },
            lastHeartbeatAtMs = now
        )

        runtimeState = next
        val saved = saveRuntime(next)
        recoveryBlocked = !saved

        startHeartbeatLoop()
        startLiveTickLoop()
        updateNotification()

        if (!saved) {
            return failed(
                "RUNTIME_SAVE_FAILED",
                "GPS is paused, but pause state could not be saved."
            )
        }

        return completed(driveId, DriveCommandBridge.State.PAUSED)
    }

    private suspend fun resumeDriveInternal(
        driveId: String
    ): DriveCommandBridge.Outcome {
        if (activeDriveId == null) {
            if (!multipleSessionsHeld) finishService()
            return failed("NO_ACTIVE_DRIVE", "There is no bound drive to resume.")
        }

        if (activeDriveId != driveId) {
            return failed(
                "DRIVE_ID_MISMATCH",
                "The requested drive is not the current drive."
            )
        }

        if (isStopping) {
            return failed("DRIVE_STOPPING", "This drive is being finalized.")
        }

        val previous = runtimeState
        if (previous == null) {
            holdForRecovery("Pause information is unavailable. Use Stop.")
            return failed(
                "RECOVERY_REQUIRED",
                "Pause information is unavailable."
            )
        }

        val acceptedAccountRevision = try {
            accountStore.requireCurrent(previous.ownerUserId, executingAccountRevision).revision
        } catch (error: DriveOwnership.AccessException) {
            return failed(error.code, error.message ?: "Native account context changed.")
        }

        if (!isPaused) {
            if (recoveryBlocked || locationCallback == null) {
                return failed(
                    "RECOVERY_REQUIRED",
                    "Recording state needs attention."
                )
            }
            return completed(driveId, DriveCommandBridge.State.ACTIVE)
        }

        val pausedAt = previous.pausedAtMs
        if (pausedAt == null) {
            setLiveError(
                LiveErrorCodes.RECOVERY_REQUIRED,
                "Saved state needs attention. Use Stop."
            )
            updateNotification()
            return failed("RECOVERY_REQUIRED", "Saved state needs attention.")
        }

        if (!hasLocationPermission()) {
            setLiveError(
                LiveErrorCodes.PERMISSION_MISSING,
                "Location permission is missing."
            )
            updateNotification()
            return failed(
                "PERMISSION_DENIED",
                "Location permission is required to resume recording."
            )
        }

        if (sessionElapsedMs() >= DriveRecoveryRules.MAX_DURATION_MS) {
            stopDriveInternal(driveId, "Native 24-hour session limit reached.")
            return failed(
                "DURATION_LIMIT_REACHED",
                "This drive reached the maximum session duration."
            )
        }

        acquireWakeLock()
        startLocationUpdates()
        val resumedAtElapsedMs = SystemClock.elapsedRealtime()
        recordingAccountFailure(previous.ownerUserId, acceptedAccountRevision)?.let {
            stopLocationUpdates()
            releaseWakeLock()
            return it
        }
        val now = runtimeNowMs()
        val next = previous.copy(
            pausedAtMs = null,
            completedPauses = previous.completedPauses +
                DrivePauseInterval(pausedAt, now),
            lastHeartbeatAtMs = now
        )

        if (!saveRuntime(next)) {
            stopLocationUpdates()
            releaseWakeLock()
            recoveryBlocked = true
            updateNotification()
            return failed(
                "RUNTIME_SAVE_FAILED",
                "Resume was not completed because pause state could not be saved."
            )
        }

        runtimeState = next
        recordingAccountFailure(previous.ownerUserId, acceptedAccountRevision)?.let {
            // Disk may have completed while a newer account transition arrived.
            // Restore a durable pause before acknowledging any recording state.
            pauseDriveInternal(driveId)
            return it
        }
        recoveryBlocked = false
        clearLiveError()
        isPaused = false
        consecutivePointFailures = 0

        startHeartbeatLoop()
        startLiveTickLoop()
        // Mark before enabling the clock, even if the first GPS point is still pending.
        startAttempt?.takeIf { it.driveId == driveId }?.markRecordingStarted()
        // Successful persistence commits the accepted subscription instant.
        startActiveClock(resumedAtElapsedMs)
        updateNotification()

        return completed(driveId, DriveCommandBridge.State.ACTIVE)
    }

    private suspend fun finalizeSession(
    driveId: String,
    requestedEndMs: Long? = null
    ) {
        unfinishedSessionCount = null
        val bound = activeDriveId == driveId
        val stoppedAtMs = if (bound) {
         requestedEndMs ?: runtimeNowMs()
        } else null
        val measuredMs = if (
            bound && runtimeState != null && lastErrorCode != LiveErrorCodes.CLOCK_CHANGED
        ) activeDurationMs() else null

        withContext(Dispatchers.IO) {
            val session = dao.getSession(driveId)

            if (session != null && session.status == "ACTIVE") {
                val finalized = dao.getFinalizedDrive(driveId)
                    ?: DriveFinalizer.finalizeDrive(
                        applicationContext,
                        dao,
                        session,
                        requestedEndedAtMs = stoppedAtMs,
                        measuredActiveDurationMs = measuredMs
                    )

                dao.insertFinalizedDrive(finalized)
                dao.updateSession(
                    session.copy(
                        status = "FINALIZED",
                        endedAtMs = finalized.endedAtMs,
                        updatedAtMs = System.currentTimeMillis()
                    )
                )
            }

            checkNotNull(dao.getFinalizedDrive(driveId)) {
                "A finalized drive record was not available."
            }
        }

        // Keep private owner and pause metadata while the finalized Room
        // record exists. Import must never assign an unknown owner by
        // guessing the currently signed-in account.
        // Explicit data deletion must remove both Room and this metadata.
    }

    private suspend fun stopDriveInternal(
        requestedDriveId: String?,
        reason: String? = null
    ): DriveCommandBridge.Outcome {
        if (reason != null) Log.w(TAG, reason)

        val currentId = activeDriveId

        if (
            requestedDriveId != null &&
            currentId != null &&
            requestedDriveId != currentId
        ) {
            return failed(
                "DRIVE_ID_MISMATCH",
                "The requested drive is not the current drive."
            )
        }

        if (requestedDriveId != null) {
            val found = withContext(Dispatchers.IO) {
                val session = dao.getSession(requestedDriveId)
                dao.getFinalizedDrive(requestedDriveId) != null ||
                    session?.status == "ACTIVE"
            }

            if (!found) {
                if (activeDriveId == null && !multipleSessionsHeld) {
                    finishService()
                }
                return failed(
                    "DRIVE_NOT_FOUND",
                    "No unfinished or finalized record exists for this drive."
                )
            }
        }

        val targets = when {
            requestedDriveId != null -> listOf(requestedDriveId)
            currentId != null -> listOf(currentId)
            else -> readUnfinishedSessions().map { it.driveId }
        }

        val stoppedAtMs = runtimeNowMs()
        freezeActiveClock()
        isStopping = true
        updateNotification()
        stopLocationUpdates()
        releaseWakeLock()
        heartbeatJob?.cancel()
        heartbeatJob = null
        stopLiveTickLoop()

        for (driveId in targets) {
        finalizeSession(driveId, requestedEndMs = stoppedAtMs)
        }

        val remaining = readUnfinishedSessions()

        if (remaining.isEmpty()) {
            finishService()
        } else {
            activeDriveId = null
            runtimeState = null
            isStopping = false

            if (remaining.size == 1) {
                val session = remaining.single()
                val snapshot = recoverySnapshotFor(session)

                bindSession(session)
                runtimeState = snapshot.state
                initializeActiveClock()
                rebuildProgress()
            } else {
                multipleSessionsHeld = true
            }

            holdForRecovery("Another unfinished drive remains. Use Stop.")
        }

        val completedId = requestedDriveId ?: currentId
        return if (completedId != null) {
            completed(completedId, DriveCommandBridge.State.FINALIZED)
        } else {
            completed(null, DriveCommandBridge.State.NONE)
        }
    }

    private suspend fun recoverySnapshotFor(
        session: DriveSessionEntity
    ): RecoverySnapshot {
        val evidence = withContext(Dispatchers.IO) {
            runtimeStore.readSafely(session.driveId) to
                dao.getLastPointTimestamp(session.driveId)
        }

        val state = (evidence.first as? DriveRuntimeRead.Valid)?.state
            ?.takeIf { it.startedAtMs == session.startedAtMs }

        return RecoverySnapshot(
            state,
            DriveRecoveryRules.decide(
                nowMs = System.currentTimeMillis(),
                startedAtMs = session.startedAtMs,
                sessionUpdatedAtMs = session.updatedAtMs,
                heartbeatAtMs = state?.lastHeartbeatAtMs,
                lastPointAtMs = evidence.second,
                isPaused = state?.isPaused == true,
                runtimeIsValid = state != null
            )
        )
    }

    private suspend fun recoverSession() {
        if (activeDriveId != null) return

        reconcileRuntimeRecords()

        val sessions = readUnfinishedSessions()
        val remaining =
            mutableListOf<Pair<DriveSessionEntity, RecoverySnapshot>>()
        var finalizedAny = false

        for (session in sessions) {
            val snapshot = recoverySnapshotFor(session)

            if (snapshot.decision == RecoveryDecision.FINALIZE) {
                finalizeSession(session.driveId)
                finalizedAny = true
            } else {
                remaining.add(session to snapshot)
            }
        }

        if (finalizedAny) {
            readUnfinishedSessions()
        }

        if (remaining.isEmpty()) {
            finishService()
            return
        }

        if (remaining.size > 1) {
            multipleSessionsHeld = true
            holdForRecovery(
                "Multiple unfinished drives. Use Stop All Unfinished."
            )
            return
        }

        val (session, snapshot) = remaining.single()
        bindSession(session)
        runtimeState = snapshot.state
        initializeActiveClock()
        rebuildProgress()

        when (snapshot.decision) {
            RecoveryDecision.FINALIZE ->
                stopDriveInternal(session.driveId)

            RecoveryDecision.HOLD_CLOCK ->
                holdForRecovery(
                    "Phone time changed. Drive needs attention.",
                    LiveErrorCodes.CLOCK_CHANGED
                )

            RecoveryDecision.HOLD_RUNTIME ->
                holdForRecovery(
                    "Saved pause information could not be read. Use Stop."
                )

            RecoveryDecision.KEEP_PAUSED -> {
                isPaused = true
                recoveryBlocked = false
                startHeartbeatLoop()
                startLiveTickLoop()
                updateNotification()
            }

            RecoveryDecision.PAUSE_FOR_CONFIRMATION -> {
                pauseDriveInternal(session.driveId)

                if (lastErrorCode != LiveErrorCodes.STATE_SAVE_FAILED) {
                    setLiveError(
                        LiveErrorCodes.RECOVERY_REQUIRED,
                        "Recording was interrupted. Open NJDrive50 to resume or stop."
                    )
                }
                updateNotification()
            }

            RecoveryDecision.RESUME -> {
                if (!accountStore.recordingAllowed(runtimeState?.ownerUserId)) {
                    pauseDriveInternal(session.driveId)
                    if (lastErrorCode != LiveErrorCodes.STATE_SAVE_FAILED) {
                        setLiveError(LiveErrorCodes.RECOVERY_REQUIRED,
                            "Confirm this drive's account in NJDrive50 or use notification Stop.")
                    }
                    updateNotification()
                    return
                }
                if (!hasLocationPermission()) {
                    pauseDriveInternal(session.driveId)

                    if (lastErrorCode != LiveErrorCodes.STATE_SAVE_FAILED) {
                        setLiveError(
                            LiveErrorCodes.PERMISSION_MISSING,
                            "Location permission is missing."
                        )
                    }
                    updateNotification()
                    return
                }

                // Record subscription setup as a pause during recovery too.
                val paused = pauseDriveInternal(session.driveId)
                if (paused is DriveCommandBridge.Outcome.Failed) return
                resumeDriveInternal(session.driveId)
            }
        }
    }

    private fun acceptRuntimeState(
        session: DriveSessionEntity,
        state: DriveRuntimeState
    ): Boolean {
        if (state.startedAtMs != session.startedAtMs) {
            holdForRecovery("Stored timing does not match this drive. Use Stop.")
            return false
        }

        val now = System.currentTimeMillis()
        if (
            session.startedAtMs <= 0L ||
            (
                session.startedAtMs > now &&
                    session.startedAtMs - now >
                    DriveRecoveryRules.FUTURE_TOLERANCE_MS
                ) ||
            (
                state.lastHeartbeatAtMs > now &&
                    state.lastHeartbeatAtMs - now >
                    DriveRecoveryRules.FUTURE_TOLERANCE_MS
                )
        ) {
            holdForRecovery(
                "Phone time changed. Drive needs attention.",
                LiveErrorCodes.CLOCK_CHANGED
            )
            return false
        }

        runtimeState = state
        return true
    }

    private suspend fun reconcileRuntimeRecords() {
        try {
            withContext(Dispatchers.IO) {
                for (driveId in runtimeStore.listDriveIds()) {
                    try {
                        val session = dao.getSession(driveId)
                        if (session == null || session.status != "ACTIVE") {
                            // Finalized records still need private ownership
                            // metadata for account-safe reads and import.
                            if (dao.getFinalizedDrive(driveId) == null) {
                                runtimeStore.delete(driveId)
                            }
                        }
                    } catch (cancelled: CancellationException) {
                        throw cancelled
                    } catch (error: Exception) {
                        Log.e(TAG, "Runtime record cleanup failed.", error)
                    }
                }
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            Log.e(TAG, "Runtime reconciliation failed.", error)
        }
    }

    private fun holdForRecovery(
        message: String,
        errorCode: String = LiveErrorCodes.RECOVERY_REQUIRED
    ) {
        freezeActiveClock()
        isPaused = true
        recoveryBlocked = true
        setLiveError(errorCode, message)
        stopLocationUpdates()
        releaseWakeLock()
        heartbeatJob?.cancel()
        heartbeatJob = null
        stopLiveTickLoop()
        updateNotification()
    }

    private suspend fun saveRuntime(state: DriveRuntimeState): Boolean {
        lastHeartbeatAttemptElapsedMs = SystemClock.elapsedRealtime()

        return try {
            withContext(Dispatchers.IO) {
                runtimeStore.save(state)
            }

            if (lastErrorCode == LiveErrorCodes.STATE_SAVE_FAILED) {
                clearLiveError()
                updateNotification()
            }
            true
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: Exception) {
            Log.e(TAG, "Runtime state could not be persisted.", error)
            setLiveError(
                LiveErrorCodes.STATE_SAVE_FAILED,
                ERROR_STATE_SAVE
            )
            false
        }
    }

    private fun runtimeNowMs(): Long {
        val state = runtimeState ?: return System.currentTimeMillis()
        return maxOf(
            System.currentTimeMillis(),
            state.startedAtMs,
            state.lastHeartbeatAtMs,
            state.pausedAtMs ?: state.startedAtMs,
            state.completedPauses.lastOrNull()?.endedAtMs
                ?: state.startedAtMs
        )
    }

    private fun startHeartbeatLoop() {
        heartbeatJob?.cancel()
        val driveId = activeDriveId ?: return

        heartbeatJob = scope.launch {
            while (isActive) {
                delay(DriveRuntimeStore.HEARTBEAT_WRITE_INTERVAL_MS)
                enqueue(Command.Heartbeat(driveId))
            }
        }
    }

    private suspend fun heartbeatInternal(driveId: String) {
        if (activeDriveId != driveId || isStopping) return

        if (sessionElapsedMs() >= DriveRecoveryRules.MAX_DURATION_MS) {
            stopDriveInternal(driveId, "Native 24-hour session limit reached.")
            return
        }

        val previous = runtimeState ?: return
        if (recoveryBlocked && previous.pausedAtMs == null) return

        val lastAttempt = lastHeartbeatAttemptElapsedMs
        if (
            lastAttempt != null &&
            SystemClock.elapsedRealtime() - lastAttempt <
            DriveRuntimeStore.HEARTBEAT_WRITE_INTERVAL_MS
        ) {
            return
        }

        val next = previous.copy(lastHeartbeatAtMs = runtimeNowMs())
        if (saveRuntime(next)) {
            runtimeState = next
            if (previous.pausedAtMs != null) recoveryBlocked = false
            publishLiveStats()
        } else {
            updateNotification()
        }
    }

    private fun startLiveTickLoop() {
        liveTickJob?.cancel()
        val driveId = activeDriveId ?: return

        liveTickJob = scope.launch {
            while (isActive) {
                delay(1_000L)

                // Coalesce ticks while a database operation is pending.
                if (!tickQueued) {
                    tickQueued = true
                    enqueue(Command.Tick(driveId))
                }
            }
        }
    }

    private fun stopLiveTickLoop() {
        liveTickJob?.cancel()
        liveTickJob = null
        // A queued tick still clears tickQueued when it is consumed.
    }

    private suspend fun tickInternal(driveId: String) {
        if (activeDriveId != driveId || isStopping) return

        if (sessionElapsedMs() >= DriveRecoveryRules.MAX_DURATION_MS) {
            stopDriveInternal(driveId, "Native 24-hour session limit reached.")
            return
        }

        if (progressNeedsReload) rebuildProgress(force = false)
        updateNotification(force = false)
    }

    private fun initializeElapsedClock(session: DriveSessionEntity) {
        sessionElapsedAtAnchorMs =
            (System.currentTimeMillis() - session.startedAtMs)
                .coerceAtLeast(0L)
        sessionElapsedAnchorMs = SystemClock.elapsedRealtime()
    }

    private fun sessionElapsedMs(): Long =
        sessionElapsedAtAnchorMs +
            (SystemClock.elapsedRealtime() - sessionElapsedAnchorMs)
                .coerceAtLeast(0L)

    private fun initializeActiveClock() {
        val state = runtimeState
        val now = System.currentTimeMillis()

        activeClockAtAnchorMs = if (state == null) {
            0L
        } else {
            // Reconstruct only durable evidence. A live monotonic clock
            // begins again after the resumed subscription is accepted.
            val through = minOf(now, state.pausedAtMs ?: state.lastHeartbeatAtMs)
            DriveSessionTiming.calculate(
                state.driveId, state.startedAtMs, through, state
            )?.durationMs ?: 0L
        }

        activeClockAnchorElapsedMs = SystemClock.elapsedRealtime()
        activeClockRunning = false
    }

    private fun activeDurationMs(
        nowElapsedMs: Long = SystemClock.elapsedRealtime()
    ): Long {
        val elapsed = if (activeClockRunning) {
            (nowElapsedMs - activeClockAnchorElapsedMs)
                .coerceAtLeast(0L)
        } else {
            0L
        }

        return (activeClockAtAnchorMs + elapsed)
            .coerceIn(0L, DriveRecoveryRules.MAX_DURATION_MS)
    }

    private fun startActiveClock(
        anchorElapsedMs: Long = SystemClock.elapsedRealtime()
    ) {
        if (activeClockRunning) return
        activeClockAnchorElapsedMs = anchorElapsedMs
        activeClockRunning = true
    }

    private fun freezeActiveClock() {
        val nowElapsedMs = SystemClock.elapsedRealtime()
        activeClockAtAnchorMs = activeDurationMs(nowElapsedMs)
        activeClockAnchorElapsedMs = nowElapsedMs
        activeClockRunning = false
    }

    private fun currentGpsWarning(nowElapsedMs: Long): String? {
        if (activeDriveId == null || locationCallback == null || isPaused ||
            isStopping || recoveryBlocked || !activeClockRunning) return null
        return when (gpsHealth.statusAt(nowElapsedMs)) {
            DriveGpsHealthStatus.FIRST_FIX_TIMEOUT ->
                "Waiting for location updates. Time continues; mileage may be incomplete."
            DriveGpsHealthStatus.STALE ->
                "Location updates are delayed. Time continues; mileage may be incomplete."
            else -> null
        }
    }

    private fun publishLiveStats() {
        if (isDestroying) return

        val state = when {
            isStopping -> DriveRunState.STOPPING
            recoveryBlocked || multipleSessionsHeld ->
                DriveRunState.RECOVERY_REQUIRED
            activeDriveId == null -> DriveRunState.NONE
            isPaused -> DriveRunState.PAUSED
            else -> DriveRunState.ACTIVE
        }

        // Use exactly one monotonic instant for duration and publication.
        val nowElapsedMs = SystemClock.elapsedRealtime()
        val hasBoundDrive = activeDriveId != null
        val gpsWarning = currentGpsWarning(nowElapsedMs)
        val progressWarning = if (progressNeedsReload) ERROR_LIVE_REFRESH else null

        DriveLiveState.publish(
            DriveLiveStats(
                driveId = activeDriveId,
                ownerUserId = runtimeState?.ownerUserId,
                state = state,
                serviceAlive = true,
                startedAtMs = if (hasBoundDrive) sessionStartedAtMs else null,
                unfinishedSessionCount = unfinishedSessionCount,
                activeDurationMs = if (hasBoundDrive) {
                    activeDurationMs(nowElapsedMs)
                } else {
                    0L
                },
                activeDurationRunning =
                    hasBoundDrive && activeClockRunning,
                activeDurationMeasuredAtElapsedMs =
                    if (hasBoundDrive) nowElapsedMs else null,
                distanceMeters = distanceTracker.distanceMeters.takeIf {
                    hasBoundDrive && it.isFinite() && it >= 0.0
                } ?: 0.0,
                distanceAvailable = !hasBoundDrive || (!progressNeedsReload &&
                    !distanceTracker.needsRebuild && distanceTracker.distanceMeters.isFinite() &&
                    distanceTracker.distanceMeters >= 0.0),
                pointCount = if (hasBoundDrive) storedPointCount else 0,
                lastPointAtMs =
                    if (hasBoundDrive) lastStoredPointAtMs else null,
                lastFixArrivalElapsedMs =
                    if (hasBoundDrive) lastFixArrivalElapsedMs else null,
                errorCode = lastErrorCode ?: if (progressWarning != null) {
                    LiveErrorCodes.LIVE_REFRESH_FAILED
                } else gpsWarning?.let { LiveErrorCodes.NO_LOCATION_UPDATES },
                // Private inputs for a read-only live lighting projection.
                // They are never serialized by the JavaScript whitelist.
                lightingRuntime = runtimeState?.takeIf {
                    it.driveId == activeDriveId && !recoveryBlocked && !multipleSessionsHeld &&
                        lastErrorCode != LiveErrorCodes.CLOCK_CHANGED
                },
                lightingLatitude = lightingPoint?.latitude,
                lightingLongitude = lightingPoint?.longitude,
                lightingMeasuredAtWallMs = if (hasBoundDrive) runtimeNowMs() else null,
                lastError = lastError ?: progressWarning ?: gpsWarning
            ),
            nowElapsedMs = nowElapsedMs
        )
    }

    private fun finishService() {
        freezeActiveClock()
        stopLocationUpdates()
        releaseWakeLock()
        heartbeatJob?.cancel()
        heartbeatJob = null
        stopLiveTickLoop()

        activeDriveId = null
        sessionStartedAtMs = null
        runtimeState = null
        multipleSessionsHeld = false
        isPaused = false
        isStopping = false
        recoveryBlocked = false
        clearLiveError()
        consecutivePointFailures = 0
        lastHeartbeatAttemptElapsedMs = null
        unfinishedSessionCount = null
        lastFixArrivalElapsedMs = null
        gpsHealth.clear()

        distanceTracker = DriveDistanceTracker()
        lightingPoint = null
        storedPointCount = 0
        lastStoredPointAtMs = null
        progressNeedsReload = false
        lastProgressRebuildAttemptElapsedMs = null
        activeClockAtAnchorMs = 0L
        activeClockRunning = false
        lastNotificationAtElapsedMs = null

        DriveLiveState.clear()

        if (stopSelfResult(processingStartId)) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        }
    }

    private fun setupLocationRequest() {
        locationRequest = LocationRequest.Builder(
            Priority.PRIORITY_HIGH_ACCURACY,
            1_000L
        )
            .setMinUpdateIntervalMillis(500L)
            .setMinUpdateDistanceMeters(0f)
            .setMaxUpdateDelayMillis(0L)
            .build()
    }

    @SuppressLint("MissingPermission")
    private suspend fun startLocationUpdates() {
        val driveId = activeDriveId
            ?: throw ServiceCommandException(
                "NO_ACTIVE_DRIVE",
                "There is no bound drive to record."
            )

        if (!hasLocationPermission()) {
            throw ServiceCommandException(
                "PERMISSION_DENIED",
                "Location permission is missing."
            )
        }

        if (locationCallback != null) return

        lastFixArrivalElapsedMs = null
        gpsHealth.clear()
        locationGeneration++
        val generation = locationGeneration

        val callback = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                for (location in result.locations) {
                    handleLocation(location, driveId, generation)
                }
            }

            override fun onLocationAvailability(
                availability: LocationAvailability
            ) {
                if (
                    generation == locationGeneration &&
                    !availability.isLocationAvailable
                ) {
                    Log.w(TAG, "Location currently unavailable.")
                }
            }
        }

        locationCallback = callback

        try {
            withTimeout(LOCATION_START_TIMEOUT_MS) {
                suspendCancellableCoroutine<Unit> { continuation ->
                    fusedClient.requestLocationUpdates(
                        locationRequest,
                        callback,
                        mainLooper
                    ).addOnCompleteListener { task ->
                        if (!continuation.isActive) {
                            try {
                                fusedClient.removeLocationUpdates(callback)
                            } catch (error: Exception) {
                                Log.w(
                                    TAG,
                                    "Late location subscription cleanup failed.",
                                    error
                                )
                            }
                        } else if (task.isSuccessful) {
                            continuation.resume(Unit)
                        } else {
                            Log.e(
                                TAG,
                                "Location subscription was not accepted.",
                                task.exception
                            )
                            continuation.resumeWithException(
                                ServiceCommandException(
                                    "LOCATION_START_FAILED",
                                    "Android could not start location updates."
                                )
                            )
                        }
                    }
                }
            }
            gpsHealth.start(SystemClock.elapsedRealtime())
        } catch (timeout: TimeoutCancellationException) {
            stopLocationUpdates()
            throw ServiceCommandException(
                "LOCATION_START_TIMEOUT",
                "Location subscription did not finish in time."
            )
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (error: SecurityException) {
            stopLocationUpdates()
            throw ServiceCommandException(
                "PERMISSION_DENIED",
                "Android denied the location subscription."
            )
        } catch (error: Exception) {
            stopLocationUpdates()
            throw error
        }
    }

    private fun stopLocationUpdates() {
        locationGeneration++
        lastFixArrivalElapsedMs = null
        gpsHealth.clear()

        val callback = locationCallback ?: return
        locationCallback = null

        try {
            fusedClient.removeLocationUpdates(callback)
        } catch (error: Exception) {
            Log.w(TAG, "Could not remove location updates.", error)
        }
    }

    private fun handleLocation(
        location: Location,
        driveId: String,
        generation: Long
    ) {
        if (
            activeDriveId != driveId ||
            generation != locationGeneration ||
            isPaused || isStopping || isDestroying
        ) {
            return
        }

        if (!accountStore.recordingAllowed(runtimeState?.ownerUserId)) {
            enqueue(Command.Pause(driveId))
            return
        }

        if (sessionElapsedMs() >= DriveRecoveryRules.MAX_DURATION_MS) {
            enqueue(
                Command.Stop(driveId, "Native 24-hour session limit reached.")
            )
            return
        }

        if (!hasLocationPermission()) {
            setLiveError(
                LiveErrorCodes.PERMISSION_MISSING,
                "Location permission was revoked."
            )
            enqueue(Command.Pause(driveId))
            return
        }

        val nowElapsedMs = SystemClock.elapsedRealtime()
        val previousWarning = currentGpsWarning(nowElapsedMs)
        lastFixArrivalElapsedMs = nowElapsedMs
        // Health uses measured fix time; callback arrival remains separate.
        // Keep the existing raw-point recording path even for old evidence.
        if (location.latitude.isFinite() && location.longitude.isFinite() &&
            location.latitude in -90.0..90.0 && location.longitude in -180.0..180.0) {
            gpsHealth.observeFix(location.elapsedRealtimeNanos / 1_000_000L, nowElapsedMs)
        }
        if (previousWarning != currentGpsWarning(nowElapsedMs)) updateNotification()
        renewWakeLock()

        enqueue(
            Command.Record(
                DrivePointEntity(
                    driveId = driveId,
                    timestampMs = location.time,
                    elapsedRealtimeNanos = location.elapsedRealtimeNanos,
                    latitude = location.latitude,
                    longitude = location.longitude,
                    speedMetersPerSecond =
                        if (location.hasSpeed()) location.speed else null,
                    bearingDegrees =
                        if (location.hasBearing()) location.bearing else null,
                    altitudeMeters =
                        if (location.hasAltitude()) location.altitude else null,
                    accuracyMeters =
                        if (location.hasAccuracy()) location.accuracy else null,
                    provider = location.provider
                )
            )
        )
    }

    private fun acquireWakeLock() {
        if (wakeLock?.isHeld == true) return

        val manager = getSystemService(Context.POWER_SERVICE)
            as? PowerManager ?: return

        wakeLock = manager.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            WAKE_LOCK_TAG
        ).apply {
            setReferenceCounted(false)
            acquire(WAKE_LOCK_TIMEOUT_MS)
        }
    }

    private fun renewWakeLock() {
        val lock = wakeLock
        if (lock == null || !lock.isHeld) {
            acquireWakeLock()
        } else {
            lock.acquire(WAKE_LOCK_TIMEOUT_MS)
        }
    }

    private fun releaseWakeLock() {
        wakeLock?.let {
            if (it.isHeld) it.release()
        }
        wakeLock = null
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description =
                    "Visible while NJDrive50 records an active drive."
            }

            getSystemService(NotificationManager::class.java)
                ?.createNotificationChannel(channel)
        }
    }

    private fun promoteToForeground(): Boolean {
        return try {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                buildForegroundNotification(),
                ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
            )
            lastNotificationAtElapsedMs = SystemClock.elapsedRealtime()
            true
        } catch (error: Exception) {
            Log.e(TAG, "Could not start foreground service.", error)
            false
        }
    }

    private fun formatNotificationDuration(durationMs: Long): String {
        val seconds = durationMs.coerceIn(
            0L,
            DriveRecoveryRules.MAX_DURATION_MS
        ) / 1_000L

        return String.format(
            Locale.US,
            "%02d:%02d:%02d",
            seconds / 3_600L,
            (seconds % 3_600L) / 60L,
            seconds % 60L
        )
    }

    private fun buildForegroundNotification(): Notification {
        val stopIntent = Intent(this, DriveTrackingService::class.java).apply {
            action = ACTION_STOP
            activeDriveId?.let { putExtra(EXTRA_DRIVE_ID, it) }
        }

        val stopPendingIntent = PendingIntent.getService(
            this,
            NOTIFICATION_ID,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_SINGLE_TOP
        }

        val openPendingIntent = PendingIntent.getActivity(
            this,
            NOTIFICATION_ID + 1,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val gpsWarning = currentGpsWarning(SystemClock.elapsedRealtime())
        val progressWarning = if (progressNeedsReload) ERROR_LIVE_REFRESH else null
        val text = when {
            isStopping -> "Saving drive."
            lastError != null -> checkNotNull(lastError)
            progressWarning != null -> progressWarning
            gpsWarning != null -> gpsWarning
            multipleSessionsHeld -> "Multiple unfinished drives need attention."
            recoveryBlocked -> "Drive recovery needs attention."
            isPaused -> "Drive tracking is paused."
            activeDriveId == null -> "Preparing drive recording."
            else -> "Drive tracking is active."
        }

        val nowElapsedMs = SystemClock.elapsedRealtime()
        val durationMs = activeDurationMs(nowElapsedMs)
        val hasBoundDrive = activeDriveId != null && !multipleSessionsHeld

        val clockText = if (runtimeState != null && !recoveryBlocked) {
            formatNotificationDuration(durationMs) + " active"
        } else {
            "Timing needs reconciliation"
        }

        val meters = distanceTracker.distanceMeters
        val mileageText = if (
            !progressNeedsReload && meters.isFinite() && meters >= 0.0
        ) {
            String.format(Locale.US, "%.1f mi", meters / 1609.344)
        } else {
            "Mileage needs refresh"
        }

        val progress = if (hasBoundDrive) {
            "$clockText\nDistance: $mileageText"
        } else {
            null
        }

        val clockRunning = hasBoundDrive &&
            activeClockRunning && !isPaused && !isStopping && !recoveryBlocked

        val stopLabel = if (multipleSessionsHeld) {
            "Stop All Unfinished"
        } else {
            "Stop Drive"
        }

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("NJDRIVE50")
            .setContentText(text)
            .setSmallIcon(R.drawable.ic_stat_drive)
            .setContentIntent(openPendingIntent)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setShowWhen(clockRunning)
            .setUsesChronometer(clockRunning)
            .addAction(
                android.R.drawable.ic_media_pause,
                stopLabel,
                stopPendingIntent
            )

        if (clockRunning) {
            // Android renders the running stopwatch independently of JS.
            // Native monotonic duration determines its display anchor.
            builder.setWhen(System.currentTimeMillis() - durationMs)
        }

        if (progress != null) {
            builder.setStyle(
                NotificationCompat.BigTextStyle().bigText("$text\n$progress")
            )
        } else {
            builder.setStyle(NotificationCompat.BigTextStyle().bigText(text))
        }

        return builder.build()
    }

    private fun updateNotification(force: Boolean = true) {
        publishLiveStats()
        if (isDestroying) return

        val nowElapsedMs = SystemClock.elapsedRealtime()
        val last = lastNotificationAtElapsedMs

        if (
            !force && last != null &&
            nowElapsedMs - last < NOTIFICATION_REFRESH_INTERVAL_MS
        ) {
            return
        }

        try {
            val manager = getSystemService(NotificationManager::class.java)
                ?: return

            manager.notify(NOTIFICATION_ID, buildForegroundNotification())
            lastNotificationAtElapsedMs = nowElapsedMs
        } catch (error: Exception) {
            Log.w(TAG, "Could not update notification.", error)
        }
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        // Removing the activity from recents does not stop recording.
    }

    override fun onDestroy() {
        isDestroying = true
        if (runningService === this) runningService = null
        DriveCommandBridge.fail(
            inFlightRequestId,
            "COMMAND_OUTCOME_UNKNOWN",
            "Service interrupted. Check native drive state."
        )

        heartbeatJob?.cancel()
        stopLiveTickLoop()
        stopLocationUpdates()
        releaseWakeLock()
        commands.close()

        while (true) {
            val queued = commands.tryReceive().getOrNull() ?: break
            DriveCommandBridge.fail(
                queued.requestId,
                "SERVICE_UNAVAILABLE",
                "Recording service stopped before this command was processed."
            )
        }

        DriveLiveState.clear()
        job.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
