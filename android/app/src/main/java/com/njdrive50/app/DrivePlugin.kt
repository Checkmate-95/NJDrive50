package com.njdrive50.app

import android.Manifest
import android.app.NotificationManager
import android.os.Build
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.content.pm.PackageManager
import android.util.Log
import androidx.core.content.ContextCompat
import androidx.core.app.NotificationManagerCompat
import androidx.room.withTransaction
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.njdrive50.app.db.DriveDatabase
import com.njdrive50.app.db.FinalizedDriveEntity
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

@CapacitorPlugin(
    name = "Drive",
    permissions = [
        Permission(
            strings = [
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            ],
            alias = "location"
        ),
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "notifications"
        )
    ]
)
class DrivePlugin : Plugin() {

    companion object {
        private const val TAG = "DrivePlugin"
        private const val COMMAND_TIMEOUT_MS = 30_000L
        private const val STOP_TIMEOUT_MS = 120_000L
    }

    private val job = SupervisorJob()
    private val scope = CoroutineScope(Dispatchers.Main.immediate + job)

    private val pendingCalls = ConcurrentHashMap<String, PluginCall>()

    private data class PermissionStart(val call: PluginCall, val revision: String)
    private val permissionStarts = ConcurrentHashMap<String, PermissionStart>()

    @Volatile
    private var destroyed = false

    private fun hasLocationPermission(): Boolean {
        val fineGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        val coarseGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        return fineGranted || coarseGranted
    }

    private fun requiredDriveId(call: PluginCall): String? {
        val driveId = call.getString("driveId")
            ?.takeIf { it.isNotBlank() }

        if (driveId == null) {
            call.reject("driveId is required.", "INVALID_ARGUMENT")
        }

        return driveId
    }

    private fun requiredUserId(call: PluginCall): String? {
        val userId = call.getString("userId")?.takeIf { it.isNotBlank() }

        if (userId == null) {
            call.reject(
                "Sign in before accessing native drive data.",
                "AUTH_REQUIRED"
            )
        }

        return userId
    }

    private suspend fun requireOwnedDrive(
        driveId: String,
        userId: String
    ) {
        withContext(Dispatchers.IO) {
            val database = DriveDatabase.getInstance(context)

            database.withTransaction {
                val dao = database.driveDao()
                val session = dao.getSession(driveId)

                if (
                    session == null &&
                    dao.getFinalizedDrive(driveId) == null
                ) {
                    throw DriveOwnership.AccessException(
                        "DRIVE_NOT_FOUND",
                        "No native drive record exists for this drive."
                    )
                }

                DriveOwnership.requireOwnedRuntime(
                    driveId = driveId,
                    userId = userId,
                    read = DriveRuntimeStore(context).readSafely(driveId),
                    expectedStartedAtMs = session?.startedAtMs
                )
            }
        }
    }

    private fun hasNotificationRuntimePermission(): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED

    private fun resolveNotificationPermissions(call: PluginCall) {
        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }

        try {
            val runtimeAllowed = hasNotificationRuntimePermission()
            val appEnabled = NotificationManagerCompat.from(context)
                .areNotificationsEnabled()

            val channelEnabled = if (
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ) {
                val manager = context.getSystemService(
                    NotificationManager::class.java
                )
                val channel = manager?.getNotificationChannel(
                    DriveTrackingService.CHANNEL_ID
                )

                // Before the first service start, its channel may not exist.
                manager != null && (
                    channel == null ||
                        channel.importance != NotificationManager.IMPORTANCE_NONE
                )
            } else {
                true
            }

            call.resolve(
                JSObject().apply {
                    put("display", if (runtimeAllowed) "granted" else "denied")
                    put("enabled", runtimeAllowed && appEnabled && channelEnabled)
                }
            )
        } catch (error: Exception) {
            Log.e(TAG, "Notification permission check failed.", error)
            call.reject(
                "Notification permission could not be checked.",
                "NOTIFICATION_CHECK_FAILED"
            )
        }
    }

    /** Opens settings only. Permission is checked again on the next Start. */
    @PluginMethod
    fun openNotificationSettings(call: PluginCall) {
        val host = activity
        if (destroyed || host == null) {
            call.reject("Open NJDrive50 before opening settings.", "SETTINGS_UNAVAILABLE")
            return
        }

        host.runOnUiThread {
            if (destroyed || host.isFinishing || host.isDestroyed) {
                call.reject("Open NJDrive50 before opening settings.", "SETTINGS_UNAVAILABLE")
                return@runOnUiThread
            }

            val destinations = mutableListOf<Intent>()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                // When app notifications are blocked, open the app-level
                // controls first. Otherwise expose the existing drive channel.
                try {
                    val manager = context.getSystemService(NotificationManager::class.java)
                    val channel = manager?.getNotificationChannel(DriveTrackingService.CHANNEL_ID)
                    if (
                        hasNotificationRuntimePermission() &&
                        NotificationManagerCompat.from(context).areNotificationsEnabled() &&
                        channel != null
                    ) {
                        destinations.add(Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).apply {
                            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                            putExtra(Settings.EXTRA_CHANNEL_ID, DriveTrackingService.CHANNEL_ID)
                        })
                    }
                } catch (error: Exception) {
                    Log.w(TAG, "Channel settings could not be checked; using app settings.", error)
                }
                destinations.add(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                })
            }
            destinations.add(Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}")
            ))

            for (destination in destinations) {
                try {
                    host.startActivity(destination)
                    call.resolve(JSObject().apply { put("opened", true) })
                    return@runOnUiThread
                } catch (error: ActivityNotFoundException) {
                    Log.w(TAG, "Settings destination is unavailable.", error)
                } catch (error: SecurityException) {
                    Log.w(TAG, "Settings destination was denied.", error)
                }
            }
            call.reject("Android settings could not be opened.", "SETTINGS_UNAVAILABLE")
        }
    }

    @PluginMethod
    fun checkNotificationPermissions(call: PluginCall) {
        resolveNotificationPermissions(call)
    }

    @PluginMethod
    fun requestNotificationPermissions(call: PluginCall) {
        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }

        if (hasNotificationRuntimePermission()) {
            resolveNotificationPermissions(call)
            return
        }

        try {
            requestPermissionForAlias(
                "notifications",
                call,
                "notificationPermsCallback"
            )
        } catch (error: Exception) {
            Log.e(TAG, "Notification permission request failed.", error)
            call.reject(
                "Android could not request notification permission.",
                "PERMISSION_REQUEST_FAILED"
            )
        }
    }

    @PermissionCallback
    private fun notificationPermsCallback(call: PluginCall) {
        resolveNotificationPermissions(call)
    }

    @PluginMethod
    fun startDrive(call: PluginCall) {
        val driveId = requiredDriveId(call) ?: return
        val userId = requiredUserId(call) ?: return

        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }

        val account = try {
            DriveAccountContextStore(context).requireCurrent(userId)
        } catch (error: DriveOwnership.AccessException) {
            call.reject(error.message, error.code)
            return
        }

        // A coarse-only grant is usable. The UI may separately explain
        // that precise location improves tracking quality.
        if (!hasLocationPermission()) {
            permissionStarts[call.callbackId] = PermissionStart(call, account.revision)
            try {
                requestPermissionForAlias("location", call, "locationPermsCallback")
            } catch (error: Exception) {
                permissionStarts.remove(call.callbackId)
                call.reject("Android could not request location permission.", "PERMISSION_REQUEST_FAILED")
            }
            return
        }

        sendCommand(
            call = call,
            driveId = driveId,
            userId = userId,
            action = DriveTrackingService.ACTION_START,
            expectedState = DriveCommandBridge.State.ACTIVE,
            accountRevision = account.revision
        )
    }

    @PermissionCallback
    private fun locationPermsCallback(call: PluginCall) {
        val pending = permissionStarts.remove(call.callbackId)
        if (destroyed || pending == null) {
            call.reject("The permission request is no longer current. Try Start again.", "ACCOUNT_CONTEXT_CHANGED")
            return
        }
        val driveId = requiredDriveId(call) ?: return
        val userId = requiredUserId(call) ?: return

        if (!hasLocationPermission()) {
            call.reject(
                "Location permission was denied.",
                "PERMISSION_DENIED"
            )
            return
        }

        sendCommand(
            call = call,
            driveId = driveId,
            userId = userId,
            action = DriveTrackingService.ACTION_START,
            expectedState = DriveCommandBridge.State.ACTIVE,
            accountRevision = pending.revision
        )
    }

    @PluginMethod
    fun pauseDrive(call: PluginCall) {
        val driveId = requiredDriveId(call) ?: return
        val userId = requiredUserId(call) ?: return

        sendCommand(
            call = call,
            driveId = driveId,
            userId = userId,
            action = DriveTrackingService.ACTION_PAUSE,
            expectedState = DriveCommandBridge.State.PAUSED
        )
    }

    @PluginMethod
    fun resumeDrive(call: PluginCall) {
        val driveId = requiredDriveId(call) ?: return
        val userId = requiredUserId(call) ?: return

        if (!hasLocationPermission()) {
            call.reject(
                "Location permission is required to resume recording.",
                "PERMISSION_DENIED"
            )
            return
        }

        sendCommand(
            call = call,
            driveId = driveId,
            userId = userId,
            action = DriveTrackingService.ACTION_RESUME,
            expectedState = DriveCommandBridge.State.ACTIVE
        )
    }

    @PluginMethod
    fun stopDrive(call: PluginCall) {
        val driveId = requiredDriveId(call) ?: return
        val userId = requiredUserId(call) ?: return

        sendCommand(
            call = call,
            driveId = driveId,
            userId = userId,
            action = DriveTrackingService.ACTION_STOP,
            expectedState = DriveCommandBridge.State.FINALIZED
        )
    }

    @PluginMethod
    fun setAccountContext(call: PluginCall) {
        if (!call.data.has("userId")) {
            call.reject("userId must be a signed-in UID or null.", "INVALID_ARGUMENT")
            return
        }
        val raw = call.data.opt("userId")
        val userId: String? = when {
            raw == JSONObject.NULL -> null
            raw is String && raw.isNotBlank() -> raw
            else -> {
                call.reject("userId must be a signed-in UID or null.", "INVALID_ARGUMENT")
                return
            }
        }

        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }
        val store = DriveAccountContextStore(context)
        val account = store.begin(userId)
        scope.launch {
            try {
                val saved = withContext(Dispatchers.IO) { store.persist(account) }
                if (!saved) {
                    call.reject("A newer account transition replaced this request.", "ACCOUNT_CONTEXT_CHANGED")
                    return@launch
                }
                sendCommand(call, null, userId, DriveTrackingService.ACTION_SET_ACCOUNT,
                    null, account.revision)
            } catch (cancelled: CancellationException) {
                call.reject("Account setup was interrupted. Retry to confirm native state.", "COMMAND_OUTCOME_UNKNOWN")
                throw cancelled
            } catch (error: DriveOwnership.AccessException) {
                call.reject(error.message, error.code)
            }
        }
    }

    private fun sendCommand(
        call: PluginCall,
        driveId: String?,
        userId: String?,
        action: String,
        expectedState: DriveCommandBridge.State?,
        accountRevision: String? = null
    ) {
        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }

        val revision = try {
            val store = DriveAccountContextStore(context)
            if (action == DriveTrackingService.ACTION_SET_ACCOUNT) {
                val current = store.current()
                if (current.userId != userId || current.revision != accountRevision) {
                    throw DriveOwnership.AccessException("ACCOUNT_CONTEXT_CHANGED", "A newer account context is active.")
                }
                current.revision
            } else {
                store.requireCurrent(userId, accountRevision).revision
            }
        } catch (error: DriveOwnership.AccessException) {
            call.reject(error.message, error.code)
            return
        }

        scope.launch {
            val request = DriveCommandBridge.createRequest()
            pendingCalls[request.requestId] = call

            var commandDispatched = false

            try {
                val intent = Intent(
                    context,
                    DriveTrackingService::class.java
                ).apply {
                    this.action = action
                    putExtra(DriveTrackingService.EXTRA_ACCOUNT_REVISION, revision)

                    putExtra(
                        DriveTrackingService.EXTRA_DRIVE_ID,
                        driveId
                    )

                    putExtra(
                        DriveTrackingService.EXTRA_REQUEST_ID,
                        request.requestId
                    )

                    putExtra(
                        DriveTrackingService.EXTRA_USER_ID,
                        userId
                    )
                }

                if (action == DriveTrackingService.ACTION_DELETE_LOCAL_DATA) {
                    intent.putExtra(
                        DriveTrackingService.EXTRA_DELETE_DRIVE_LOGS,
                        call.getBoolean("deleteDriveLogs") ?: true
                    )
                }

                if (action == DriveTrackingService.ACTION_SET_ACCOUNT) {
                    // No background service start is needed just to set an account.
                    // A future service reads the durable boundary before recovery.
                    if (!DriveTrackingService.deliverAccountContext(userId, revision, request.requestId)) {
                        pendingCalls.remove(request.requestId)?.resolve(JSObject().apply { put("success", true) })
                        return@launch
                    }
                } else {
                    // Recheck after a coroutine dispatch before sending any command.
                    DriveAccountContextStore(context).requireCurrent(userId, revision)
                    val component = if (action == DriveTrackingService.ACTION_START) {
                        ContextCompat.startForegroundService(context, intent)
                    } else {
                        context.startService(intent)
                    }
                    if (component == null) {
                        rejectPending(request.requestId, "Recording service could not be found.", "SERVICE_START_FAILED")
                        return@launch
                    }
                }

                commandDispatched = true

                val timeoutMs = if (
                    action == DriveTrackingService.ACTION_STOP ||
                    action == DriveTrackingService.ACTION_DELETE_LOCAL_DATA
                ) {
                    STOP_TIMEOUT_MS
                } else {
                    COMMAND_TIMEOUT_MS
                }

                val outcome = withTimeout(timeoutMs) {
                    request.reply.await()
                }

                when (outcome) {
                    is DriveCommandBridge.Outcome.Failed -> {
                        rejectPending(
                            request.requestId,
                            outcome.message,
                            outcome.code
                        )
                    }

                    is DriveCommandBridge.Outcome.Completed -> {
                        if (
                            expectedState != null && (
                                outcome.driveId != driveId ||
                                outcome.state != expectedState
                            )
                        ) {
                            rejectPending(
                                request.requestId,
                                "Unexpected service reply. Check native drive state.",
                                "COMMAND_OUTCOME_UNKNOWN"
                            )
                            return@launch
                        }

                        val result = if (expectedState == null) {
                            // Account changes expose no bound drive identifiers.
                            JSObject().apply { put("success", true) }
                        } else if (
                            expectedState ==
                            DriveCommandBridge.State.FINALIZED
                        ) {
                            // The service has acknowledged finalization.
                            // Read its stored result once; no polling loop.
                            val entity = withContext(Dispatchers.IO) {
                                DriveDatabase.getInstance(context)
                                    .driveDao()
                                    .getFinalizedDrive(checkNotNull(driveId))
                            }

                            if (entity == null) {
                                rejectPending(
                                    request.requestId,
                                    "Finalized drive could not be read. Check native state.",
                                    "FINALIZED_RECORD_UNAVAILABLE"
                                )
                                return@launch
                            }

                            entity.toJSObject()
                        } else {
                            JSObject().apply {
                                put("driveId", driveId)
                                put("status", outcome.state.name)
                            }
                        }

                        pendingCalls.remove(request.requestId)
                            ?.resolve(result)
                    }
                }
            } catch (access: DriveOwnership.AccessException) {
                rejectPending(request.requestId, access.message ?: "Account context changed.", access.code)
            } catch (timeout: TimeoutCancellationException) {
                // A timeout cancels waiting, not the service command.
                // React must reconcile native state instead of saving
                // a separate JavaScript fallback drive.
                rejectPending(
                    request.requestId,
                    "Service reply timed out. The command may still complete. Check native drive state.",
                    "COMMAND_TIMEOUT"
                )
            } catch (cancelled: CancellationException) {
                rejectPending(
                    request.requestId,
                    "Plugin interrupted. Check native drive state.",
                    "COMMAND_OUTCOME_UNKNOWN"
                )
                throw cancelled
            } catch (error: Exception) {
                Log.e(TAG, "Recording command failed.", error)

                rejectPending(
                    request.requestId,
                    if (commandDispatched) {
                        "Command outcome is uncertain. Check native drive state."
                    } else {
                        "Android could not dispatch the recording command."
                    },
                    if (commandDispatched) {
                        "COMMAND_OUTCOME_UNKNOWN"
                    } else {
                        "SERVICE_START_FAILED"
                    }
                )
            } finally {
                DriveCommandBridge.abandon(request.requestId)
                pendingCalls.remove(request.requestId)
            }
        }
    }

    private fun rejectPending(
        requestId: String,
        message: String,
        code: String
    ) {
        pendingCalls.remove(requestId)?.reject(message, code)
    }

    @PluginMethod
    fun getLiveStats(call: PluginCall) {
        val userId = requiredUserId(call) ?: return
        if (destroyed) {
            call.reject(
                "Drive plugin is unavailable.",
                "PLUGIN_UNAVAILABLE"
            )
            return
        }

        scope.launch {
            try {
                val fields = DriveLiveReader.read(
                    database = DriveDatabase.getInstance(context),
                    runtimeStore = DriveRuntimeStore(context)
                )

                // NONE and unbound multi-session recovery contain no
                // individual drive details. A bound drive must be owned.
                val resultDriveId = fields["driveId"] as? String
                if (resultDriveId != null) {
                    requireOwnedDrive(resultDriveId, userId)
                }

                val result = JSObject()

                for ((key, value) in fields) {
                    // Preserve unknown evidence as explicit JSON null.
                    result.put(key, value ?: JSONObject.NULL)
                }

                call.resolve(result)
            } catch (cancelled: CancellationException) {
                call.reject(
                    "Live drive read was interrupted.",
                    "READ_INTERRUPTED"
                )
                throw cancelled
            } catch (changing: DriveLiveReader.StateChangingException) {
                call.reject(
                    "Native drive state is changing. Refresh native state.",
                    "LIVE_STATE_CHANGING"
                )
            } catch (access: DriveOwnership.AccessException) {
                call.reject(
                    access.message ?: "Native drive access was denied.",
                    access.code
                )
            } catch (error: Exception) {
                Log.e(TAG, "Live drive read failed.", error)
                call.reject(
                    "Native drive state could not be read.",
                    "READ_FAILED"
                )
            }
        }
    }

    @PluginMethod
    fun getDriveRoute(call: PluginCall) {
        val userId = requiredUserId(call) ?: return
        val driveId = requiredDriveId(call) ?: return

        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }

        val rawMaxPoints = call.data.opt("maxPoints")
        val maxPoints = if (
            rawMaxPoints == null || rawMaxPoints == JSONObject.NULL
        ) {
            DriveRouteReader.DEFAULT_MAX_POINTS
        } else {
            val numericValue = (rawMaxPoints as? Number)?.toDouble()

            if (
                numericValue == null ||
                !numericValue.isFinite() ||
                numericValue < 2.0 ||
                numericValue > DriveRouteReader.HARD_MAX_POINTS.toDouble() ||
                numericValue != numericValue.toInt().toDouble()
            ) {
                call.reject(
                    "maxPoints must be an integer between 2 and " +
                        DriveRouteReader.HARD_MAX_POINTS + ".",
                    "INVALID_ARGUMENT"
                )
                return
            }

            numericValue.toInt()
        }

        scope.launch {
            try {
                requireOwnedDrive(driveId, userId)

                val preview = DriveRouteReader.read(
                    database = DriveDatabase.getInstance(context),
                    driveId = driveId,
                    maxPoints = maxPoints
                )

                // Reject if metadata disappeared or ownership changed
                // while the route was being read.
                requireOwnedDrive(driveId, userId)

                val coordinates = org.json.JSONArray()

                for (point in preview.routeCoords) {
                    coordinates.put(
                        JSObject().apply {
                            put("lat", point.lat)
                            put("lng", point.lng)
                            put("timestampMs", point.timestampMs)
                            put("breakBefore", point.breakBefore)
                        }
                    )
                }

                call.resolve(
                    JSObject().apply {
                        put("driveId", preview.driveId)
                        put("pointCount", preview.pointCount)
                        put("validPointCount", preview.validPointCount)
                        put("returnedPointCount", preview.returnedPointCount)
                        put("downsampled", preview.downsampled)
                        put("routeCoords", coordinates)
                    }
                )
            } catch (cancelled: CancellationException) {
                call.reject(
                    "Route read was interrupted.",
                    "READ_INTERRUPTED"
                )
                throw cancelled
            } catch (missing: DriveRouteReader.DriveNotFoundException) {
                call.reject(
                    "No native drive record exists for this drive.",
                    "DRIVE_NOT_FOUND"
                )
            } catch (invalid: IllegalArgumentException) {
                call.reject(
                    invalid.message ?: "Invalid route request.",
                    "INVALID_ARGUMENT"
                )
            } catch (access: DriveOwnership.AccessException) {
                call.reject(
                    access.message ?: "Native drive access was denied.",
                    access.code
                )
            } catch (error: Exception) {
                Log.e(TAG, "Native route read failed.", error)
                call.reject(
                    "Native route could not be read.",
                    "READ_FAILED"
                )
            }
        }
    }

    @PluginMethod
    fun getDriveById(call: PluginCall) {
        val userId = requiredUserId(call) ?: return
        val driveId = requiredDriveId(call) ?: return

        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }

        scope.launch {
            try {
                requireOwnedDrive(driveId, userId)

                val entity = withContext(Dispatchers.IO) {
                    DriveDatabase.getInstance(context)
                        .driveDao()
                        .getFinalizedDrive(driveId)
                }

                if (entity == null) {
                    call.reject(
                        "No finalized drive was found.",
                        "DRIVE_NOT_FOUND"
                    )
                    return@launch
                }

                requireOwnedDrive(driveId, userId)
                call.resolve(entity.toJSObject())
            } catch (cancelled: CancellationException) {
                call.reject(
                    "Drive lookup was interrupted.",
                    "READ_INTERRUPTED"
                )
                throw cancelled
            } catch (access: DriveOwnership.AccessException) {
                call.reject(
                    access.message ?: "Native drive access was denied.",
                    access.code
                )
            } catch (error: Exception) {
                Log.e(TAG, "Drive lookup failed.", error)
                call.reject(
                    "Finalized drive could not be read.",
                    "READ_FAILED"
                )
            }
        }
    }

    /** Read-only account-filtered pages. No import acknowledgement or deletion. */
    @PluginMethod
    fun listFinalizedDrives(call: PluginCall) {
        val userId = requiredUserId(call) ?: return
        if (destroyed) {
            call.reject("Drive plugin is unavailable.", "PLUGIN_UNAVAILABLE")
            return
        }
        val rawLimit = call.data.opt("limit")
        val numericLimit = if (rawLimit == null || rawLimit == JSONObject.NULL) {
            25.0
        } else (rawLimit as? Number)?.toDouble()
        if (
            numericLimit == null || !numericLimit.isFinite() ||
            numericLimit < 1.0 || numericLimit > 50.0 ||
            numericLimit != numericLimit.toInt().toDouble()
        ) {
            call.reject("limit must be an integer between 1 and 50.", "INVALID_ARGUMENT")
            return
        }
        val limit = numericLimit.toInt()
        val rawCursor = call.data.opt("cursor")
        val cursor = if (rawCursor == null || rawCursor == JSONObject.NULL) {
            null
        } else rawCursor as? JSONObject
        val cursorId = cursor?.opt("driveId") as? String
        val cursorTime = (cursor?.opt("finalizedAtMs") as? Number)?.toDouble()
        if (
            rawCursor != null && rawCursor != JSONObject.NULL && (
                cursor == null || cursorId.isNullOrBlank() || cursorTime == null ||
                !cursorTime.isFinite() || cursorTime < 0.0 ||
                cursorTime > 9_007_199_254_740_991.0 ||
                cursorTime != cursorTime.toLong().toDouble()
            )
        ) {
            call.reject("A valid finalized-drive cursor is required.", "INVALID_ARGUMENT")
            return
        }

        scope.launch {
            try {
                val owned = withContext(Dispatchers.IO) {
                    val dao = DriveDatabase.getInstance(context).driveDao()
                    val runtimeStore = DriveRuntimeStore(context)
                    if (cursorId != null) {
                        val row = dao.getFinalizedDrive(cursorId)
                            ?: throw DriveOwnership.AccessException(
                                "INVALID_ARGUMENT", "The finalized-drive cursor is no longer available."
                            )
                        DriveOwnership.requireOwnedRuntime(
                            row.driveId, userId, runtimeStore.readSafely(row.driveId), row.startedAtMs
                        )
                        if (row.finalizedAtMs != cursorTime!!.toLong()) {
                            throw DriveOwnership.AccessException(
                                "INVALID_ARGUMENT", "The finalized-drive cursor does not match its record."
                            )
                        }
                    }
                    var afterTime = cursorTime?.toLong() ?: 0L
                    var afterId = cursorId ?: ""
                    val found = mutableListOf<FinalizedDriveEntity>()
                    // One extra owned row proves there is another page.
                    // Foreign rows remain native-only, including their IDs.
                    while (found.size <= limit) {
                        ensureActive()
                        val page = dao.getFinalizedPage(afterTime, afterId, 100)
                        if (page.isEmpty()) break
                        for (row in page) {
                            ensureActive()
                            afterTime = row.finalizedAtMs
                            afterId = row.driveId
                            val accessible = try {
                                DriveOwnership.requireOwnedRuntime(
                                    row.driveId, userId, runtimeStore.readSafely(row.driveId), row.startedAtMs
                                )
                                true
                            } catch (access: DriveOwnership.AccessException) {
                                when (access.code) {
                                    "OWNER_MISMATCH", "OWNER_UNKNOWN", "RUNTIME_INVALID" -> false
                                    else -> throw access
                                }
                            }
                            if (accessible) found.add(row)
                            if (found.size > limit) break
                        }
                        if (found.size > limit || page.size < 100) break
                    }
                    found
                }
                val rows = owned.take(limit)
                // Recheck before exposing any data if metadata changed while reading.
                for (row in rows) requireOwnedDrive(row.driveId, userId)
                val resultRows = org.json.JSONArray()
                for (row in rows) resultRows.put(row.toJSObject())
                val nextCursor = if (owned.size > limit) {
                    val last = rows.last()
                    JSObject().apply {
                        put("finalizedAtMs", last.finalizedAtMs)
                        put("driveId", last.driveId)
                    }
                } else null
                call.resolve(JSObject().apply {
                    put("drives", resultRows)
                    put("nextCursor", nextCursor ?: JSONObject.NULL)
                })
            } catch (cancelled: CancellationException) {
                call.reject("Finalized-drive listing was interrupted.", "READ_INTERRUPTED")
                throw cancelled
            } catch (access: DriveOwnership.AccessException) {
                call.reject(access.message ?: "Native drive access was denied.", access.code)
            } catch (error: Exception) {
                Log.e(TAG, "Finalized-drive listing failed.", error)
                call.reject("Finalized drives could not be read.", "READ_FAILED")
            }
        }
    }

    @PluginMethod
    fun deleteAllLocalData(call: PluginCall) {
        val userId = requiredUserId(call) ?: return
        val raw = call.data.opt("deleteDriveLogs")
        if (raw != null && raw != JSONObject.NULL && raw !is Boolean) {
            call.reject("deleteDriveLogs must be a boolean.", "INVALID_ARGUMENT")
            return
        }
        sendCommand(
            call = call, driveId = null, userId = userId,
            action = DriveTrackingService.ACTION_DELETE_LOCAL_DATA,
            expectedState = null
        )
    }

    private fun FinalizedDriveEntity.toJSObject(): JSObject {
        return JSObject().apply {
            put("driveId", driveId)
            put("startedAtMs", startedAtMs)
            put("endedAtMs", endedAtMs)
            put("durationMs", durationMs)
            put("dayDurationMs", dayDurationMs)
            put("nightDurationMs", nightDurationMs)
            put("distanceMeters", distanceMeters ?: JSONObject.NULL)
            put("verificationStatus", verificationStatus)
            put("driveType", driveType)
            put("pointCount", pointCount)
            put("finalizedAtMs", finalizedAtMs)
            put("schemaVersion", schemaVersion)
        }
    }

    override fun handleOnDestroy() {
        destroyed = true
        for (pending in permissionStarts.values) {
            pending.call.reject("Plugin closed before location permission completed.", "PLUGIN_UNAVAILABLE")
        }
        permissionStarts.clear()

        for (requestId in pendingCalls.keys) {
            rejectPending(
                requestId,
                "Plugin closed. Check native drive state.",
                "COMMAND_OUTCOME_UNKNOWN"
            )
            DriveCommandBridge.abandon(requestId)
        }

        // Cancels plugin waits only. Native recording has its own scope.
        job.cancel()
        super.handleOnDestroy()
    }
}
