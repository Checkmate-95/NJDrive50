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

  // Firebase UID. Optional during integration so existing callers compile.
  // Only a newly created native session receives this owner.
  userId?: string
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

// The service can also return codes outside this list.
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

export interface DriveCommandError {
  code?: DriveRejectionCode | (string & {})
  message?: string
}

export function getDriveErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code
    return typeof code === 'string' ? code : null
  }
  return null
}

// These outcomes require native reconciliation.
// Do not save a separate JavaScript fallback drive.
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

  // Advice only. getLiveStats does not perform recovery actions.
  recoveryDecision: NativeRecoveryDecision | null
}

export interface NativeDriveRouteCoord {
  lat: number
  lng: number
  timestampMs: number

  // True for the first point and when a recorded GPS gap over
  // 60 seconds occurs before this sampled point.
  // Start a new map line here.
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

  // Rows with latitude and longitude in valid coordinate ranges.
  validPointCount: number

  returnedPointCount: number
  downsampled: boolean

  // Ordered display coordinates with valid endpoints preserved.
  // Do not calculate mileage or drive hours from this preview.
  routeCoords: NativeDriveRouteCoord[]
}

export interface NativeNotificationPermissionStatus {
  // Automatically treated as granted before Android 13.
  display: 'granted' | 'denied'

  // Also checks app notifications and the native notification channel.
  enabled: boolean
}

export interface NativeDrivePlugin {
  checkNotificationPermissions(): Promise<NativeNotificationPermissionStatus>

  // Requests runtime permission when needed.
  // Does not start recording or change disabled notification settings.
  requestNotificationPermissions(): Promise<NativeNotificationPermissionStatus>

  // Resolves after Android accepts the location subscription.
  // This does not guarantee that a GPS fix has arrived.
  startDrive(options: StartDriveOptions): Promise<StartDriveResult>

  // Resolves after GPS is paused and pause metadata is saved.
  pauseDrive(options: {
    driveId: string
  }): Promise<PauseDriveResult>

  // Resolves after pause metadata is saved and Android accepts
  // the resumed location subscription.
  resumeDrive(options: {
    driveId: string
  }): Promise<ResumeDriveResult>

  // A timeout does not cancel finalization or prove failure.
  stopDrive(options: {
    driveId: string
  }): Promise<FinalizedDrive>

  // Read-only. Does not resume or finalize drives.
  getLiveStats(options: NativeDriveReadOptions): Promise<NativeDriveLiveStats>

  getDriveRoute(options: GetDriveRouteOptions): Promise<NativeDriveRoute>

  getDriveById(options: NativeDriveReadOptions & {
    driveId: string
  }): Promise<FinalizedDrive>

  deleteAllLocalData(): Promise<DeleteAllLocalDataResult>
}

// No web implementation is registered.
// Guard native calls with Capacitor.isNativePlatform().
const Drive = registerPlugin<NativeDrivePlugin>('Drive')

export default Drive