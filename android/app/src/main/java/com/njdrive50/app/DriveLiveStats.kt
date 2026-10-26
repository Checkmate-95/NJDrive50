package com.njdrive50.app

import android.os.SystemClock
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong

internal enum class DriveRunState {
    NONE,
    ACTIVE,
    PAUSED,
    RECOVERY_REQUIRED,
    STOPPING
}

internal object LiveErrorCodes {
    const val NO_LOCATION_UPDATES = "NO_LOCATION_UPDATES"
    const val POINT_WRITE_FAILING = "POINT_WRITE_FAILING"
    const val STATE_SAVE_FAILED = "STATE_SAVE_FAILED"
    const val PERMISSION_MISSING = "PERMISSION_MISSING"
    const val CLOCK_CHANGED = "CLOCK_CHANGED"
    const val LIVE_REFRESH_FAILED = "LIVE_REFRESH_FAILED"
    const val RECOVERY_REQUIRED = "RECOVERY_REQUIRED"
    const val OTHER = "OTHER"
}

internal const val DEFAULT_MAX_EXTRAPOLATION_MS = 10 * 60 * 1000L

/**
 * Immutable state published by DriveTrackingService.
 *
 * Coordinates are retrieved separately.
 * ownerUserId is native-only and must never be returned to JavaScript.
 *
 * serviceAlive describes the service at publication time, not read time.
 * Nullable evidence means unknown, not zero or healthy.
 */
internal data class DriveLiveStats(
    val sequence: Long = 0L,
    val publishedAtElapsedMs: Long = 0L,
    val driveId: String? = null,
    val ownerUserId: String? = null,
    val state: DriveRunState = DriveRunState.NONE,
    val serviceAlive: Boolean = false,
    val startedAtMs: Long? = null,

    /**
     * Unfinished Room sessions, including multiple held sessions.
     * Null means the count has not been reconciled.
     */
    val unfinishedSessionCount: Int? = null,

    /**
     * Duration at the monotonic measurement anchor.
     *
     * Readers may extrapolate only when running is true and the anchor
     * exists. The reader must separately decide whether to reconcile
     * the snapshot. Its age does not prove service death.
     */
    val activeDurationMs: Long = 0L,
    val activeDurationRunning: Boolean = false,
    val activeDurationMeasuredAtElapsedMs: Long? = null,

    val distanceMeters: Double = 0.0,
    val pointCount: Int = 0,

    /**
     * Wall-clock timestamp of the latest successfully stored point.
     */
    val lastPointAtMs: Long? = null,

    /**
     * Monotonic arrival time of the latest accepted GPS fix callback
     * in the current location subscription.
     *
     * Reset when the subscription stops or a different drive is bound.
     * Arrival does not prove accuracy, persistence, or a recent fix.
     */
    val lastFixArrivalElapsedMs: Long? = null,

    val errorCode: String? = null,
    val lastError: String? = null,
    // Native-only: unknown/rebuilding mileage must not appear as a measured zero.
    val distanceAvailable: Boolean = true,
    // Native-only inputs. Only calculated duration fields cross the bridge.
    val lightingRuntime: DriveRuntimeState? = null,
    val lightingLatitude: Double? = null,
    val lightingLongitude: Double? = null,
    val lightingMeasuredAtWallMs: Long? = null
)

/**
 * Pure reader helpers. All times are supplied by the caller.
 */
internal fun DriveLiveStats.snapshotAgeMs(nowElapsedMs: Long): Long =
    (nowElapsedMs - publishedAtElapsedMs).coerceAtLeast(0L)

internal fun DriveLiveStats.activeDurationAt(
    nowElapsedMs: Long,
    maxExtrapolationMs: Long = DEFAULT_MAX_EXTRAPOLATION_MS
): Long {
    require(maxExtrapolationMs >= 0L) {
        "maxExtrapolationMs must be nonnegative."
    }

    val maximum = DriveRecoveryRules.MAX_DURATION_MS
    val base = activeDurationMs.coerceIn(0L, maximum)
    val anchor = activeDurationMeasuredAtElapsedMs

    if (!activeDurationRunning || anchor == null) return base

    val additional = (nowElapsedMs - anchor)
        .coerceIn(0L, maxExtrapolationMs)
        .coerceAtMost(maximum - base)

    return base + additional
}

/**
 * Signals that extrapolation has exhausted its display allowance.
 * It does not declare the service stopped or alter native state.
 */
internal fun DriveLiveStats.durationExtrapolationCapped(
    nowElapsedMs: Long,
    maxExtrapolationMs: Long = DEFAULT_MAX_EXTRAPOLATION_MS
): Boolean {
    require(maxExtrapolationMs >= 0L) {
        "maxExtrapolationMs must be nonnegative."
    }

    val anchor = activeDurationMeasuredAtElapsedMs ?: return false
    if (!activeDurationRunning) return false

    return (nowElapsedMs - anchor).coerceAtLeast(0L) >=
        maxExtrapolationMs
}

/**
 * Explicit JavaScript whitelist.
 *
 * Do not serialize DriveLiveStats directly. Ownership and internal
 * service evidence are deliberately excluded.
 *
 * The plugin must reconcile absent/unusable snapshots with Room.
 * This mapper performs no database reads and never resumes a drive.
 */
internal fun DriveLiveStats.toJsFields(
    nowElapsedMs: Long,
    maxExtrapolationMs: Long = DEFAULT_MAX_EXTRAPOLATION_MS
): Map<String, Any?> = mapOf(
    "sequence" to sequence,
    "processEpoch" to DriveLiveState.processEpoch,
    "snapshotAgeMs" to snapshotAgeMs(nowElapsedMs),
    "driveId" to driveId,
    "state" to state.name,
    "unfinishedSessionCount" to unfinishedSessionCount,
    "startedAtMs" to startedAtMs,
    "activeDurationMs" to activeDurationAt(
        nowElapsedMs,
        maxExtrapolationMs
    ),
    "activeDurationRunning" to activeDurationRunning,
    "durationExtrapolationCapped" to durationExtrapolationCapped(
        nowElapsedMs,
        maxExtrapolationMs
    ),
    "distanceMeters" to distanceMeters.takeIf { distanceAvailable && it.isFinite() && it >= 0.0 },
    "pointCount" to pointCount,
    "lastPointAtMs" to lastPointAtMs,
    "lastFixAgeMs" to lastFixArrivalElapsedMs?.let {
        (nowElapsedMs - it).coerceAtLeast(0L)
    },
    "errorCode" to errorCode,
    "errorMessage" to lastError
) + DriveLiveLighting.fields(
    durationMs = activeDurationAt(nowElapsedMs, maxExtrapolationMs),
    driveId = driveId,
    startedAtMs = startedAtMs,
    throughMs = lightingMeasuredAtWallMs?.let { wall ->
        wall + if (activeDurationRunning && state == DriveRunState.ACTIVE) {
            (nowElapsedMs - publishedAtElapsedMs).coerceIn(0L, maxExtrapolationMs)
        } else 0L
    },
    runtime = lightingRuntime,
    latitude = lightingLatitude,
    longitude = lightingLongitude
)

/**
 * Process-local immutable snapshot cache.
 *
 * Room remains the durable source. An empty cache does not prove
 * that there are no unfinished drives.
 *
 * The service serializes publication and clearing.
 * Sequence numbers restart after process death; processEpoch lets
 * readers reset their sequence baseline when that happens.
 */
internal object DriveLiveState {

    val processEpoch: String = UUID.randomUUID().toString()

    private val sequenceCounter = AtomicLong(0L)

    @Volatile
    private var current = DriveLiveStats()

    fun read(): DriveLiveStats = current

    fun publish(
        stats: DriveLiveStats,
        nowElapsedMs: Long = SystemClock.elapsedRealtime()
    ) {
        current = stats.copy(
            sequence = sequenceCounter.incrementAndGet(),
            publishedAtElapsedMs = nowElapsedMs
        )
    }

    /**
     * Clear when the service stops managing drives.
     *
     * Leave the unfinished-session count unknown. Readers must inspect
     * Room before interpreting NONE as no unfinished drive.
     */
    fun clear(
        nowElapsedMs: Long = SystemClock.elapsedRealtime()
    ) {
        current = DriveLiveStats(
            sequence = sequenceCounter.incrementAndGet(),
            publishedAtElapsedMs = nowElapsedMs
        )
    }
}

internal enum class DriveGpsHealthStatus {
    INACTIVE,
    WAITING,
    HEALTHY,
    FIRST_FIX_TIMEOUT,
    STALE
}

/**
 * Process-local subscription health. All inputs use elapsed realtime, never
 * wall time. Fresh callbacks alone do not prove that the measured fix is fresh.
 *
 * These thresholds control warnings only. This helper cannot pause a drive,
 * change duration, reject raw evidence, or decide location accuracy/quality.
 * Its caller serializes access and clears it when a subscription ends.
 */
internal class DriveGpsHealth(
    private val firstFixTimeoutMs: Long = 60_000L,
    private val staleFixTimeoutMs: Long = 30_000L
) {
    init {
        require(firstFixTimeoutMs > 0L && staleFixTimeoutMs > 0L)
    }

    private var subscriptionStartedAtElapsedMs: Long? = null
    private var latestFreshFixElapsedMs: Long? = null

    fun start(nowElapsedMs: Long) {
        require(nowElapsedMs >= 0L)
        subscriptionStartedAtElapsedMs = nowElapsedMs
        latestFreshFixElapsedMs = null
    }

    fun clear() {
        subscriptionStartedAtElapsedMs = null
        latestFreshFixElapsedMs = null
    }

    /** Returns true only when this subscription gains newer, recent evidence. */
    fun observeFix(fixElapsedMs: Long, nowElapsedMs: Long): Boolean {
        require(nowElapsedMs >= 0L)
        if (subscriptionStartedAtElapsedMs == null || fixElapsedMs <= 0L ||
            fixElapsedMs > nowElapsedMs || nowElapsedMs - fixElapsedMs >= staleFixTimeoutMs) {
            return false
        }
        val previous = latestFreshFixElapsedMs
        if (previous != null && fixElapsedMs <= previous) return false
        latestFreshFixElapsedMs = fixElapsedMs
        return true
    }

    fun statusAt(nowElapsedMs: Long): DriveGpsHealthStatus {
        require(nowElapsedMs >= 0L)
        val started = subscriptionStartedAtElapsedMs ?: return DriveGpsHealthStatus.INACTIVE
        val fix = latestFreshFixElapsedMs
        if (fix != null) {
            return if ((nowElapsedMs - fix).coerceAtLeast(0L) >= staleFixTimeoutMs) {
                DriveGpsHealthStatus.STALE
            } else {
                DriveGpsHealthStatus.HEALTHY
            }
        }
        return if ((nowElapsedMs - started).coerceAtLeast(0L) >= firstFixTimeoutMs) {
            DriveGpsHealthStatus.FIRST_FIX_TIMEOUT
        } else {
            DriveGpsHealthStatus.WAITING
        }
    }
}
