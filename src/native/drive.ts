// src/native/drive.ts
import { registerPlugin } from '@capacitor/core'
import { beginNativeHistoryDeletion } from '../state/driveStore'
import type { DriveEntry, RouteCoord, NightCalcMode } from '../state/driveStore'

export type DriveVerificationStatus =
  | 'VERIFIED'
  | 'ESTIMATED'
  | 'INCOMPLETE'

export type DriveTypeClassification =
  | 'DAY_ONLY'
  | 'NIGHT_ONLY'
  | 'MIXED'
  | 'UNKNOWN'

export interface FinalizedDrive {
  driveId: string
  startedAtMs: number
  endedAtMs: number
  durationMs: number
  dayDurationMs: number
  nightDurationMs: number
  distanceMeters: number | null
  verificationStatus: DriveVerificationStatus
  driveType: DriveTypeClassification
  pointCount: number
  finalizedAtMs: number
  schemaVersion: number
}

export interface StartDriveOptions {
  driveId: string

  // Current authenticated Firebase UID.
  // Only a newly created native session receives this owner.
  userId: string
}

export interface StartDriveResult {
  driveId: string
  status: 'ACTIVE'
}

export interface PauseDriveResult {
  driveId: string
  status: 'PAUSED'
}

export interface ResumeDriveResult {
  driveId: string
  status: 'ACTIVE'
}

export interface DeleteAllLocalDataResult {
  success: boolean
}

// Codes the native plugin rejects with. The service can also send its own
// code in a failed reply, so callers must handle codes outside this list.
export type DriveRejectionCode =
  | 'AUTH_REQUIRED'
  | 'ACCOUNT_CONTEXT_CHANGED'
  | 'ACCOUNT_CONTEXT_UNAVAILABLE'
  | 'ANOTHER_DRIVE_ACTIVE'
  | 'RECOVERY_REQUIRED'
  | 'DRIVE_PAUSED'
  | 'DRIVE_STOPPING'
  | 'DRIVE_ALREADY_ENDED'
  | 'DRIVE_ID_MISMATCH'
  | 'NO_ACTIVE_DRIVE'
  | 'DURATION_LIMIT_REACHED'
  | 'LOCATION_NOT_RUNNING'
  | 'LOCATION_START_FAILED'
  | 'LOCATION_START_TIMEOUT'
  | 'RUNTIME_SAVE_FAILED'
  | 'FOREGROUND_START_FAILED'
  | 'SERVICE_UNAVAILABLE'
  | 'NOTIFICATION_CHECK_FAILED'
  | 'SETTINGS_UNAVAILABLE'
  | 'OWNERSHIP_REVIEW_REQUIRED'
  | 'OWNER_UNKNOWN'
  | 'OWNER_MISMATCH'
  | 'RUNTIME_INVALID'
  | 'RUNTIME_UNAVAILABLE'
  | 'INVALID_ARGUMENT'
  | 'PLUGIN_UNAVAILABLE'
  | 'PERMISSION_DENIED'
  | 'PERMISSION_REQUEST_FAILED'
  | 'SERVICE_START_FAILED'
  | 'COMMAND_TIMEOUT'
  | 'COMMAND_OUTCOME_UNKNOWN'
  | 'FINALIZED_RECORD_UNAVAILABLE'
  | 'LIVE_STATE_CHANGING'
  | 'READ_INTERRUPTED'
  | 'READ_FAILED'
  | 'DRIVE_NOT_FOUND'
  | 'DRIVE_STILL_ACTIVE'
  | 'DELETE_INTERRUPTED'
  | 'DELETE_FAILED'

// Native rejections provide a message and usually a code.
// Promise rejection values still need checking inside catch blocks.
export interface DriveCommandError {
  code?: DriveRejectionCode | (string & {})
  message?: string
}

// Returns the native rejection code, or null when the value has none.
export function getDriveErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code
    return typeof code === 'string' ? code : null
  }
  return null
}

// After these rejections the native command may still have completed.
// Read native state (getLiveStats) and reconcile; do not save a separate
// JavaScript fallback drive.
// A false result does not prove that native state was unchanged.
export function isDriveOutcomeUncertain(error: unknown): boolean {
  const code = getDriveErrorCode(error)
  return code === 'COMMAND_TIMEOUT' || code === 'COMMAND_OUTCOME_UNKNOWN'
}

export type DriveCommandAction = 'start' | 'pause' | 'resume' | 'stop'

// These messages describe the rejected request, without treating a missing
// reply as proof that recording stopped or that a finalized row was lost.
export function getDriveCommandErrorMessage(
  error: unknown,
  action: DriveCommandAction,
): string {
  const code = getDriveErrorCode(error)
  switch (code) {
    case 'AUTH_REQUIRED':
      return 'Sign in before starting or changing a drive.'
    case 'ACCOUNT_CONTEXT_CHANGED':
      return 'Your account changed while this request was pending. Check the current drive before trying again.'
    case 'ACCOUNT_CONTEXT_UNAVAILABLE':
      return 'Your account could not be confirmed on this device. Reopen NJDrive50 and try again.'
    case 'OWNER_MISMATCH':
      return 'This drive belongs to another account. Sign in with the account that started it.'
    case 'OWNERSHIP_REVIEW_REQUIRED':
      return 'An unfinished drive has missing or invalid ownership information. This new drive has not started. Use Stop All Unfinished in the NJDrive50 notification. Saved records will stay on this device.'
    case 'OWNER_UNKNOWN':
      return 'The account that owns this saved drive could not be confirmed. It has been kept for review.'
    case 'ANOTHER_DRIVE_ACTIVE':
      return 'An unfinished drive already exists. Resume or stop that drive before starting another.'
    case 'PERMISSION_DENIED':
      return 'Location access is required. Allow precise or approximate location for NJDrive50 in Android settings.'
    case 'PERMISSION_REQUEST_FAILED':
      return 'Android could not show the permission request. Try again, or check NJDrive50 permissions in Android settings.'
    case 'NOTIFICATION_CHECK_FAILED':
      return 'Notification visibility could not be checked. Try Start again.'
    case 'SETTINGS_UNAVAILABLE':
      return 'Settings could not be opened. Open Android Settings, then Apps, NJDrive50, Notifications.'
    case 'DRIVE_PAUSED':
      return 'This drive is paused. Use Resume to continue it.'
    case 'DRIVE_STOPPING':
      return 'This drive is being saved. Wait for history to refresh before starting another.'
    case 'RECOVERY_REQUIRED':
      return 'Saved drive state needs attention. Review the unfinished drive and use Stop to finish it.'
    case 'RUNTIME_INVALID':
      return 'Saved timing or ownership information could not be validated. This drive has been kept for review.'
    case 'RUNTIME_UNAVAILABLE':
      return 'Saved drive state could not be read. Keep this drive and try again.'
    case 'RUNTIME_SAVE_FAILED':
      return 'Drive state could not be saved. Check the current recording status before trying again.'
    case 'LOCATION_START_FAILED':
    case 'LOCATION_START_TIMEOUT':
    case 'LOCATION_NOT_RUNNING':
      return 'Location recording could not be confirmed. Check Android location services and the current drive before trying again.'
    case 'FOREGROUND_START_FAILED':
    case 'SERVICE_START_FAILED':
    case 'SERVICE_UNAVAILABLE':
    case 'PLUGIN_UNAVAILABLE':
      return 'Android could not accept the recording request. Keep NJDrive50 open, check the current drive, and try again.'
    case 'DRIVE_ID_MISMATCH':
    case 'NO_ACTIVE_DRIVE':
    case 'DRIVE_NOT_FOUND':
      return 'The requested drive is not the current recording. Check the current drive and history before trying again.'
    case 'DRIVE_ALREADY_ENDED':
    case 'DURATION_LIMIT_REACHED':
      return 'This drive has ended. Check history for its saved record.'
    case 'FINALIZED_RECORD_UNAVAILABLE':
      return 'Stop completed, but its saved record could not be loaded. History import will retry. Do not create a replacement drive.'
    case 'COMMAND_TIMEOUT':
    case 'COMMAND_OUTCOME_UNKNOWN':
      return action === 'stop'
        ? 'Stop has not been confirmed. The drive may still be recording or already saved. Check the current drive and history before retrying.'
        : 'The recording request has not been confirmed. Native state is being refreshed; check it before trying again.'
    default:
      return action === 'stop'
        ? 'Drive save was not confirmed. Keep this drive open and check history before trying again.'
        : `${action === 'start' ? 'Start' : action === 'resume' ? 'Resume' : 'Pause'} was not confirmed. Check the current drive before trying again.`
  }
}

export type NativeDriveRunState =
  | 'NONE'
  | 'ACTIVE'
  | 'PAUSED'
  | 'RECOVERY_REQUIRED'
  | 'STOPPING'

export type NativeRecoveryDecision =
  | 'FINALIZE'
  | 'KEEP_PAUSED'
  | 'RESUME'
  | 'PAUSE_FOR_CONFIRMATION'
  | 'HOLD_CLOCK'
  | 'HOLD_RUNTIME'

export type NativeLiveErrorCode =
  | 'NO_LOCATION_UPDATES'
  | 'POINT_WRITE_FAILING'
  | 'STATE_SAVE_FAILED'
  | 'PERMISSION_MISSING'
  | 'CLOCK_CHANGED'
  | 'LIVE_REFRESH_FAILED'
  | 'RECOVERY_REQUIRED'
  | 'OTHER'

export interface NativeDriveLiveStats {
  sequence: number
  processEpoch: string

  // LIVE is a service publication; ROOM is saved evidence.
  source: 'LIVE' | 'ROOM'
  snapshotAgeMs: number | null

  driveId: string | null
  state: NativeDriveRunState
  unfinishedSessionCount: number | null
  startedAtMs: number | null

  // ROOM duration stops at saved evidence and never runs forward.
  // Null means timing cannot safely be reconstructed.
  activeDurationMs: number | null
  // Missing/null means this native build cannot supply a lighting split.
  dayDurationMs?: number | null
  nightDurationMs?: number | null
  unverifiedDurationMs?: number | null
  activeDurationRunning: boolean
  durationExtrapolationCapped: boolean

  // Null totals are used when multiple unfinished drives exist.
  distanceMeters: number | null
  pointCount: number | null
  lastPointAtMs: number | null

  // Callback-arrival age is available only from live native evidence.
  lastFixAgeMs: number | null

  errorCode: NativeLiveErrorCode | null
  errorMessage: string | null

  reconciliationRequired: boolean

  // Advice from existing recovery rules, never an action performed
  // by getLiveStats.
  recoveryDecision: NativeRecoveryDecision | null
}

export interface NativeDriveRouteCoord {
  lat: number
  lng: number
  timestampMs: number

  // True for the first point and when a recorded GPS gap over
  // 60 seconds occurs before this sampled point.
  // Start a new map line here; do not connect to the previous point.
  breakBefore: boolean
}

export interface NativeDriveReadOptions {
  // Supply the current authenticated Firebase UID.
  // Never use a UID copied from a restored drive as proof of access.
  userId: string
}

export interface GetDriveRouteOptions extends NativeDriveReadOptions {
  driveId: string

  // Integer from 2 through 2000. Defaults to 1000.
  maxPoints?: number
}

export interface NativeDriveRoute {
  driveId: string

  // All stored raw GPS rows, including invalid map coordinates.
  pointCount: number

  // Rows with latitude and longitude in the valid coordinate ranges.
  validPointCount: number

  // Number of coordinates returned in this preview.
  returnedPointCount: number
  downsampled: boolean

  // Ordered display coordinates. First and last valid points are kept.
  // Do not use this sampled preview to calculate mileage or drive hours.
  routeCoords: NativeDriveRouteCoord[]
}

export interface NativeNotificationPermissionStatus {
  // Runtime permission is automatically treated as granted before Android 13.
  display: 'granted' | 'denied'

  // Also checks app notifications and the native drive notification channel.
  // A granted runtime permission alone does not guarantee visibility.
  enabled: boolean
}

export interface NativeFinalizedDriveCursor {
  finalizedAtMs: number
  driveId: string
}

export interface NativeFinalizedDrivePage {
  drives: FinalizedDrive[]
  // Only contains an owned drive's identifier. Never exposes foreign records.
  nextCursor: NativeFinalizedDriveCursor | null
}

export interface NativeDrivePlugin {
  // Acknowledges native account handling before React clears account state.
  // Explicit null means sign-out. This never resumes or finalizes a drive.
  setAccountContext(options: {
    userId: string | null
  }): Promise<{ success: boolean }>

  // Read-only notification permission and visibility check.
  checkNotificationPermissions(): Promise<NativeNotificationPermissionStatus>

  // Requests Android notification runtime permission when needed.
  // Does not start recording or change disabled notification settings.
  requestNotificationPermissions(): Promise<NativeNotificationPermissionStatus>

  // Opens Android settings only; does not grant permission or start recording.
  // Recheck notification visibility on the next explicit Start.
  openNotificationSettings(): Promise<{ opened: boolean }>

  // Resolves after Android accepts the location subscription.
  // This does not guarantee that a GPS fix has arrived.
  startDrive(options: StartDriveOptions): Promise<StartDriveResult>

  // Resolves after GPS is paused and pause metadata is saved.
  pauseDrive(options: {
    driveId: string
    userId: string
  }): Promise<PauseDriveResult>

  // Resolves after pause metadata is saved and Android accepts
  // the resumed location subscription.
  resumeDrive(options: {
    driveId: string
    userId: string
  }): Promise<ResumeDriveResult>

  // Resolves with the native finalized record.
  // A timeout does not cancel finalization or prove failure.
  stopDrive(options: {
    driveId: string
    userId: string
  }): Promise<FinalizedDrive>

  // Read-only. Does not restart recording or finalize saved drives.
  getLiveStats(options: NativeDriveReadOptions): Promise<NativeDriveLiveStats>

  // Read-only preview for an active or saved native drive.
  getDriveRoute(options: GetDriveRouteOptions): Promise<NativeDriveRoute>

  getDriveById(options: NativeDriveReadOptions & {
    driveId: string
  }): Promise<FinalizedDrive>

  // Read-only, account-filtered listing for history reconciliation.
  // Retains native rows, including when an import or route read fails.
  listFinalizedDrives(options: NativeDriveReadOptions & {
    cursor?: NativeFinalizedDriveCursor | null
    // Integer from 1 through 50. Defaults to 25.
    limit?: number
  }): Promise<NativeFinalizedDrivePage>

  // Serialized with recording. Deletes only drives owned by this UID.
  // False validates that this account has no unfinished drive and keeps history.
  deleteAllLocalData(options: NativeDriveReadOptions & {
    deleteDriveLogs?: boolean
  }): Promise<DeleteAllLocalDataResult>
}

// On the web build there is no native implementation, so every call
// rejects. Guard calls with Capacitor.isNativePlatform().
const nativePlugin = registerPlugin<NativeDrivePlugin>('Drive')
const Drive: NativeDrivePlugin = new Proxy(nativePlugin, {
  get(target, property, receiver) {
    if (property === 'deleteAllLocalData') {
      return async (options: Parameters<NativeDrivePlugin['deleteAllLocalData']>[0]) => {
        const release = beginNativeHistoryDeletion(options.userId)
        try { return await target.deleteAllLocalData(options) } finally { release() }
      }
    }
    return Reflect.get(target, property, receiver)
  },
})

function safeNumber(value: unknown): number {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

// -----------------------------------------------------------------
// Native FinalizedDrive -> DriveEntry mapping.
// Native is the source of truth for duration/day-night/distance
// (it survives backgrounding and the JS GPS kill); fields it doesn't
// carry (weather, photo) come from the UI session. Android routes are native.
// -----------------------------------------------------------------
export function mapFinalizedDriveToEntry(
  finalized: FinalizedDrive,
  fallback: {
    weather: string | null
    startCoord: RouteCoord | null
    routeCoords: RouteCoord[]
    liveMiles: number
  } = { weather: null, startCoord: null, routeCoords: [], liveMiles: 0 }
): DriveEntry {
  const totalDurationHours = finalized.durationMs / 3_600_000
  const dayDurationHours = finalized.dayDurationMs / 3_600_000
  const nightDurationHours = finalized.nightDurationMs / 3_600_000
  const unverifiedDurationHours = Math.max(
    0, finalized.durationMs - finalized.dayDurationMs - finalized.nightDurationMs
  ) / 3_600_000

  const miles =
    finalized.distanceMeters !== null
      ? finalized.distanceMeters / 1609.344
      : safeNumber(fallback.liveMiles)

  let nightCalcMode: NightCalcMode
  let isVerifiedDay = false
  let needsReview = false

  switch (finalized.verificationStatus) {
    case "VERIFIED":
      nightCalcMode = "solar"
      isVerifiedDay = finalized.driveType === "DAY_ONLY"
      break
    case "ESTIMATED":
      nightCalcMode = "estimated"
      break
    case "INCOMPLETE":
    default:
      nightCalcMode = "unverified"
      needsReview = true
      break
  }

  // Native sums exclude explicit pauses. Whole-session wall-clock ranges
  // would include those pauses, so ranges remain unknown in this contract.
  const dayRangeStartMs: number | null = null
  const dayRangeEndMs: number | null = null
  const nightRangeStartMs: number | null = null
  const nightRangeEndMs: number | null = null

  return {
    id: finalized.driveId,
    startTime: new Date(finalized.startedAtMs).toISOString(),
    endTime: new Date(finalized.endedAtMs).toISOString(),

    totalDurationHours,
    dayDurationHours,
    nightDurationHours,
    unverifiedDurationHours,

    verifiedNightDurationHours:
      finalized.verificationStatus === "VERIFIED" ? nightDurationHours : 0,
    nightCalcMode,
    isVerifiedDay,
    needsReview: needsReview || unverifiedDurationHours > 0,

    dayRangeStartMs,
    dayRangeEndMs,
    nightRangeStartMs,
    nightRangeEndMs,

    locationEstimated: !fallback.startCoord,

    source: "timer",
    miles: safeNumber(miles),
    milesSource: "gps-accumulated",

    weather: fallback.weather,
    routeCoords: fallback.routeCoords,

    startLatitude: fallback.startCoord?.lat ?? null,
    startLongitude: fallback.startCoord?.lng ?? null,
  }
}


export default Drive
