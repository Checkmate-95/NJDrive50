// src/native/drive.ts
import { registerPlugin } from '@capacitor/core'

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
const Drive = registerPlugin<NativeDrivePlugin>('Drive')

export default Drive
