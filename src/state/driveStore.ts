// src/state/driveStore.ts
import { useSyncExternalStore } from "react"

const DRIVE_HISTORY_STORAGE_KEY_PREFIX = "njdrive50_history"
const DRIVE_HISTORY_EVENT = "njdrive50-history-change"
const DRIVE_BLOB_DB = "njdrive50-drive-blobs"
const DRIVE_BLOB_STORE = "payloads"

function isBrowser(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof localStorage !== "undefined" &&
    typeof indexedDB !== "undefined"
  )
}

export type RouteCoord = {
  lat: number
  lng: number
  timestampMs?: number
  breakBefore?: boolean
}

export type MilesSource = "routes-api" | "gps-accumulated"

export type NightCalcMode =
  | "estimated"
  | "solar"
  | "unverified"
  | "manual"
  | "verified"
  | "dmv-fixed"

export type DriveSource = "timer" | "manual"

export type DriveEntry = {
  id: string
  startTime: string
  endTime: string

  totalDurationHours: number
  dayDurationHours: number
  nightDurationHours: number

  unverifiedDurationHours?: number

  verifiedNightDurationHours?: number
  nightCalcMode?: NightCalcMode
  isVerifiedDay?: boolean
  needsReview?: boolean

  dayRangeStartMs?: number | null
  dayRangeEndMs?: number | null
  nightRangeStartMs?: number | null
  nightRangeEndMs?: number | null

  locationEstimated?: boolean
  source?: DriveSource

  miles: number
  milesSource?: MilesSource

  startLatitude?: number | null
  startLongitude?: number | null

  weather?: string | null
  notes?: string

  teenPhoto?: string
  routeCoords?: RouteCoord[]
}

export type DriveBlobPayload = {
  teenPhoto?: string
  routeCoords?: RouteCoord[]
}

export type PersistedDriveEntry = Omit<
  DriveEntry,
  "teenPhoto" | "routeCoords"
> & {
  hasTeenPhoto?: boolean
  hasRouteCoords?: boolean
}

function safeNumber(value: unknown): number {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : 0
}

export function isDriveVerified(drive: DriveEntry): boolean {
  if (drive.needsReview === true) return false

  return (
    (drive.nightCalcMode === "solar" &&
      safeNumber(drive.verifiedNightDurationHours) > 0) ||
    drive.isVerifiedDay === true
  )
}

let activeUserId: string | null = null
let historyGeneration = 0
let historyLoadId = 0
let storageWriteTail: Promise<void> = Promise.resolve()
const storageEpochs = new Map<string, number>()

function queueStorageWrite<T>(
  operation: () => Promise<T>
): Promise<T> {
  const next = storageWriteTail.then(operation, operation)

  storageWriteTail = next.then(
    () => undefined,
    () => undefined
  )

  return next
}

function storageEpoch(userId: string): number {
  return storageEpochs.get(userId) ?? 0
}

export type NativeHistoryContext = {
  userId: string
  generation: number
  epoch: number
  revision: number
}

type NativeImportReceipt = {
  status: "saved" | "deleted"
  routeComplete: boolean
}

const NATIVE_RECEIPTS_PREFIX = "njdrive50_native_imports"
const nativeImportRevisions = new Map<string, number>()
const nativeDeletionCounts = new Map<string, number>()
let historyReady = false

function receiptKey(userId: string): string {
  return `${NATIVE_RECEIPTS_PREFIX}:${userId}`
}

function readNativeReceipts(
  userId: string
): Map<string, NativeImportReceipt> {
  const raw = localStorage.getItem(receiptKey(userId))
  if (!raw) return new Map()

  const value: unknown = JSON.parse(raw)
  const data = value as {
    version?: unknown
    entries?: unknown
  } | null

  if (data?.version !== 1 || !Array.isArray(data.entries)) {
    throw new Error(
      "Native import receipts could not be read safely."
    )
  }

  const result = new Map<string, NativeImportReceipt>()

  for (const valueEntry of data.entries) {
    const item = valueEntry as {
      driveId?: unknown
      status?: unknown
      routeComplete?: unknown
    } | null

    if (
      !item ||
      typeof item.driveId !== "string" ||
      !item.driveId.trim() ||
      (item.status !== "saved" && item.status !== "deleted") ||
      typeof item.routeComplete !== "boolean" ||
      result.has(item.driveId)
    ) {
      throw new Error(
        "Native import receipts could not be read safely."
      )
    }

    result.set(item.driveId, {
      status: item.status,
      routeComplete: item.routeComplete,
    })
  }

  return result
}

function writeNativeReceipts(
  userId: string,
  receipts: Map<string, NativeImportReceipt>
): void {
  localStorage.setItem(
    receiptKey(userId),
    JSON.stringify({
      version: 1,
      entries: [...receipts].map(([driveId, receipt]) => ({
        driveId,
        ...receipt,
      })),
    })
  )
}

function recordDeletedNativeIds(
  userId: string,
  ids: string[]
): void {
  if (!ids.length) return

  const receipts = readNativeReceipts(userId)

  for (const id of ids) {
    receipts.set(id, {
      status: "deleted",
      routeComplete: false,
    })
  }

  // Persist before removing entries, so a failed write
  // cannot resurrect them.
  writeNativeReceipts(userId, receipts)
}

export function getNativeHistoryContext(
  userId: string
): NativeHistoryContext {
  if (
    !isBrowser() ||
    !historyReady ||
    activeUserId !== userId ||
    (nativeDeletionCounts.get(userId) ?? 0) > 0
  ) {
    throw new Error(
      "Account history is not ready for native reconciliation."
    )
  }

  return {
    userId,
    generation: historyGeneration,
    epoch: storageEpoch(userId),
    revision: nativeImportRevisions.get(userId) ?? 0,
  }
}

export function nativeHistoryContextIsCurrent(
  context: NativeHistoryContext
): boolean {
  return (
    isBrowser() &&
    historyReady &&
    activeUserId === context.userId &&
    historyGeneration === context.generation &&
    storageEpoch(context.userId) === context.epoch &&
    (nativeImportRevisions.get(context.userId) ?? 0) ===
      context.revision &&
    (nativeDeletionCounts.get(context.userId) ?? 0) === 0
  )
}

/**
 * The bridge fences imports while any account-scoped
 * native deletion is pending.
 */
export function beginNativeHistoryDeletion(
  userId: string
): () => void {
  nativeImportRevisions.set(
    userId,
    (nativeImportRevisions.get(userId) ?? 0) + 1
  )

  nativeDeletionCounts.set(
    userId,
    (nativeDeletionCounts.get(userId) ?? 0) + 1
  )

  let released = false

  return () => {
    if (released) return
    released = true

    nativeDeletionCounts.set(
      userId,
      Math.max(
        0,
        (nativeDeletionCounts.get(userId) ?? 1) - 1
      )
    )

    nativeImportRevisions.set(
      userId,
      (nativeImportRevisions.get(userId) ?? 0) + 1
    )
  }
}

export function getNativeImportStatus(
  context: NativeHistoryContext,
  driveId: string
): "pending" | "done" | "deleted" {
  if (!nativeHistoryContextIsCurrent(context)) {
    throw new Error("Account history changed.")
  }

  const receipt = readNativeReceipts(context.userId).get(
    driveId
  )

  if (receipt?.status === "deleted") return "deleted"

  if (
    receipt?.routeComplete &&
    driveHistory.some((entry) => entry.id === driveId)
  ) {
    return "done"
  }

  return "pending"
}

/**
 * Resolves only after metadata, available blobs,
 * and the receipt are stored.
 */
export async function saveNativeDriveToHistory(
  entry: DriveEntry,
  context: NativeHistoryContext,
  routeComplete: boolean
): Promise<DriveEntry | null> {
  const incoming = normalizeDriveEntry(entry)

  if (!incoming) {
    throw new Error(
      "The native drive could not be mapped to history."
    )
  }

  let committed: DriveEntry | null = null

  await queueStorageWrite(async () => {
    const requireCurrent = () => {
      if (!nativeHistoryContextIsCurrent(context)) {
        throw new Error(
          "Account history changed during native save."
        )
      }
    }

    requireCurrent()

    let receipts = readNativeReceipts(context.userId)
    if (receipts.get(incoming.id)?.status === "deleted") {
      return
    }

    const previous = driveHistory.find(
      (value) => value.id === incoming.id
    )

    // A transient read failure must not erase an existing blob.
    const payload = previous
      ? await loadDriveBlobPayload(
          incoming.id,
          context.userId
        )
      : undefined

    requireCurrent()

    receipts = readNativeReceipts(context.userId)
    if (receipts.get(incoming.id)?.status === "deleted") {
      return
    }

    const existing = driveHistory.find(
      (value) => value.id === incoming.id
    )

    if (previous && !existing) return

    const route = existing?.routeCoords?.length
      ? existing.routeCoords
      : normalizeRouteCoords(payload?.routeCoords) ??
        incoming.routeCoords

    let merged: DriveEntry = existing
      ? {
          ...existing,
          weather: existing.weather ?? incoming.weather,
          startLatitude:
            existing.startLatitude ?? incoming.startLatitude,
          startLongitude:
            existing.startLongitude ??
            incoming.startLongitude,
          routeCoords: route,
          teenPhoto:
            existing.teenPhoto ?? payload?.teenPhoto,
        }
      : incoming

    await saveDriveBlobPayload(
      incoming.id,
      {
        routeCoords: merged.routeCoords,
        teenPhoto: merged.teenPhoto,
      },
      context.userId
    )

    requireCurrent()

    receipts = readNativeReceipts(context.userId)
    if (receipts.get(incoming.id)?.status === "deleted") {
      return
    }

    // User edits made during a blob write win over native totals.
    const latest = driveHistory.find(
      (value) => value.id === incoming.id
    )

    if (existing && !latest) return

    if (latest) {
      merged = {
        ...latest,
        weather: latest.weather ?? merged.weather,
        startLatitude:
          latest.startLatitude ?? merged.startLatitude,
        startLongitude:
          latest.startLongitude ?? merged.startLongitude,
        routeCoords: latest.routeCoords?.length
          ? latest.routeCoords
          : merged.routeCoords,
        teenPhoto: latest.teenPhoto ?? merged.teenPhoto,
      }
    }

    const next = driveHistory.some(
      (value) => value.id === incoming.id
    )
      ? driveHistory.map((value) =>
          value.id === incoming.id ? merged : value
        )
      : [...driveHistory, merged].sort((a, b) =>
          a.startTime.localeCompare(b.startTime)
        )

    const key = getHistoryStorageKey(context.userId)

    if (!key) {
      throw new Error(
        "An account history key is required."
      )
    }

    localStorage.setItem(
      key,
      JSON.stringify(next.map(toPersistedDriveEntry))
    )

    receipts.set(incoming.id, {
      status: "saved",
      routeComplete:
        routeComplete ||
        receipts.get(incoming.id)?.routeComplete === true,
    })

    // Publish metadata even if the separate receipt write fails.
    // The native row remains retryable.
    let receiptError: unknown

    try {
      writeNativeReceipts(context.userId, receipts)
    } catch (error) {
      receiptError = error
    }

    // No await between final guards, durable writes,
    // and publication.
    ++historyLoadId
    driveHistory = next
    cachedSnapshot = [...next]
    committed = merged
    emitDriveHistoryChange()

    if (receiptError !== undefined) {
      throw receiptError
    }
  })

  return committed
}

let driveHistory: DriveEntry[] = []
let cachedSnapshot: DriveEntry[] = []

function getHistoryStorageKey(
  userId: string | null
): string | null {
  if (!userId) return null
  return `${DRIVE_HISTORY_STORAGE_KEY_PREFIX}:${userId}`
}

function getBlobPayloadKey(
  userId: string | null,
  driveId: string
): string | null {
  if (!userId) return null
  return `${userId}:${driveId}`
}

function emitDriveHistoryChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DRIVE_HISTORY_EVENT))
  }
}

function openDriveBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(
        new Error(
          "IndexedDB is not available in this environment."
        )
      )
      return
    }

    const request = indexedDB.open(DRIVE_BLOB_DB, 1)

    request.onupgradeneeded = () => {
      const db = request.result

      if (!db.objectStoreNames.contains(DRIVE_BLOB_STORE)) {
        db.createObjectStore(DRIVE_BLOB_STORE)
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function saveDriveBlobPayload(
  id: string,
  payload: DriveBlobPayload,
  userId: string | null
): Promise<void> {
  const blobKey = getBlobPayloadKey(userId, id)
  if (!blobKey) return

  const db = await openDriveBlobDb()

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      DRIVE_BLOB_STORE,
      "readwrite"
    )

    tx.objectStore(DRIVE_BLOB_STORE).put(payload, blobKey)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

async function loadDriveBlobPayload(
  id: string,
  userId: string | null
): Promise<DriveBlobPayload | undefined> {
  const blobKey = getBlobPayloadKey(userId, id)
  if (!blobKey) return undefined

  const db = await openDriveBlobDb()

  return new Promise<DriveBlobPayload | undefined>(
    (resolve, reject) => {
      const tx = db.transaction(
        DRIVE_BLOB_STORE,
        "readonly"
      )

      const request = tx
        .objectStore(DRIVE_BLOB_STORE)
        .get(blobKey)

      request.onsuccess = () =>
        resolve(request.result as DriveBlobPayload)

      request.onerror = () => reject(request.error)
    }
  )
}

async function deleteDriveBlobPayload(
  id: string,
  userId: string | null
): Promise<void> {
  const blobKey = getBlobPayloadKey(userId, id)
  if (!blobKey) return

  const db = await openDriveBlobDb()

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      DRIVE_BLOB_STORE,
      "readwrite"
    )

    tx.objectStore(DRIVE_BLOB_STORE).delete(blobKey)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

async function deleteAllDriveBlobPayloadsForUser(
  userId: string
): Promise<void> {
  if (!isBrowser()) return

  const db = await openDriveBlobDb()
  const prefix = `${userId}:`

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      DRIVE_BLOB_STORE,
      "readwrite"
    )

    const store = tx.objectStore(DRIVE_BLOB_STORE)
    const request = store.openCursor()

    request.onsuccess = () => {
      const cursor = request.result

      if (!cursor) return

      if (
        typeof cursor.key === "string" &&
        cursor.key.startsWith(prefix)
      ) {
        cursor.delete()
      }

      cursor.continue()
    }

    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

function normalizeRouteCoords(
  value: unknown
): RouteCoord[] | undefined {
  if (!Array.isArray(value)) return undefined

  const coords: RouteCoord[] = []
  let invalidPointSkipped = false

  for (const valuePoint of value) {
    const point = valuePoint as Partial<RouteCoord> | null

    if (
      !point ||
      typeof point !== "object" ||
      typeof point.lat !== "number" ||
      typeof point.lng !== "number" ||
      !Number.isFinite(point.lat) ||
      !Number.isFinite(point.lng) ||
      point.lat < -90 ||
      point.lat > 90 ||
      point.lng < -180 ||
      point.lng > 180
    ) {
      invalidPointSkipped = true
      continue
    }

    coords.push({
      lat: point.lat,
      lng: point.lng,
      ...(typeof point.timestampMs === "number" &&
      Number.isFinite(point.timestampMs)
        ? { timestampMs: point.timestampMs }
        : {}),
      ...(point.breakBefore === true || invalidPointSkipped
        ? { breakBefore: true }
        : {}),
    })

    invalidPointSkipped = false
  }

  return coords.length > 0 ? coords : undefined
}

function normalizeOptionalMs(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : null
}

function normalizeDriveEntry(
  value: unknown
): DriveEntry | null {
  if (!value || typeof value !== "object") return null

  const raw = value as Partial<DriveEntry>

  const totalRaw = raw.totalDurationHours
  const dayRaw = raw.dayDurationHours
  const nightRaw = raw.nightDurationHours
  const milesRaw = raw.miles

  if (
    typeof raw.id !== "string" ||
    typeof raw.startTime !== "string" ||
    typeof raw.endTime !== "string" ||
    typeof totalRaw !== "number" ||
    !Number.isFinite(totalRaw) ||
    typeof dayRaw !== "number" ||
    !Number.isFinite(dayRaw) ||
    typeof nightRaw !== "number" ||
    !Number.isFinite(nightRaw) ||
    typeof milesRaw !== "number" ||
    !Number.isFinite(milesRaw)
  ) {
    return null
  }

  const totalDurationHours = Math.max(0, totalRaw)
  let dayDurationHours = Math.max(0, dayRaw)
  let nightDurationHours = Math.max(0, nightRaw)

  let unverifiedDurationHours =
    typeof raw.unverifiedDurationHours === "number" &&
    Number.isFinite(raw.unverifiedDurationHours)
      ? Math.max(0, raw.unverifiedDurationHours)
      : 0

  let verifiedNightDurationHours =
    typeof raw.verifiedNightDurationHours === "number" &&
    Number.isFinite(raw.verifiedNightDurationHours)
      ? Math.max(0, raw.verifiedNightDurationHours)
      : undefined

  const bucketSum =
    dayDurationHours +
    nightDurationHours +
    unverifiedDurationHours

  if (bucketSum > totalDurationHours && bucketSum > 0) {
    const scale = totalDurationHours / bucketSum

    dayDurationHours *= scale
    nightDurationHours *= scale
    unverifiedDurationHours *= scale

    if (verifiedNightDurationHours !== undefined) {
      verifiedNightDurationHours *= scale
    }
  }

  const milesSource =
    raw.milesSource === "routes-api" ||
    raw.milesSource === "gps-accumulated"
      ? raw.milesSource
      : undefined

  const nightCalcMode =
    raw.nightCalcMode === "estimated" ||
    raw.nightCalcMode === "solar" ||
    raw.nightCalcMode === "unverified" ||
    raw.nightCalcMode === "manual" ||
    raw.nightCalcMode === "verified" ||
    raw.nightCalcMode === "dmv-fixed"
      ? raw.nightCalcMode
      : undefined

  const source =
    raw.source === "timer" || raw.source === "manual"
      ? raw.source
      : undefined

  const isVerifiedDay =
    typeof raw.isVerifiedDay === "boolean"
      ? raw.isVerifiedDay
      : undefined

  const needsReview =
    typeof raw.needsReview === "boolean"
      ? raw.needsReview
      : false

  const startLatitude =
    typeof raw.startLatitude === "number" &&
    Number.isFinite(raw.startLatitude)
      ? raw.startLatitude
      : null

  const startLongitude =
    typeof raw.startLongitude === "number" &&
    Number.isFinite(raw.startLongitude)
      ? raw.startLongitude
      : null

  const dayRangeStartMs = normalizeOptionalMs(
    raw.dayRangeStartMs
  )
  const dayRangeEndMs = normalizeOptionalMs(
    raw.dayRangeEndMs
  )
  const nightRangeStartMs = normalizeOptionalMs(
    raw.nightRangeStartMs
  )
  const nightRangeEndMs = normalizeOptionalMs(
    raw.nightRangeEndMs
  )

  const locationEstimated =
    typeof raw.locationEstimated === "boolean"
      ? raw.locationEstimated
      : false

  return {
    id: raw.id,
    startTime: raw.startTime,
    endTime: raw.endTime,

    totalDurationHours,
    dayDurationHours,
    nightDurationHours,
    unverifiedDurationHours,

    verifiedNightDurationHours,
    nightCalcMode,
    isVerifiedDay,
    needsReview,

    dayRangeStartMs,
    dayRangeEndMs,
    nightRangeStartMs,
    nightRangeEndMs,
    locationEstimated,

    source,

    miles: Math.max(0, milesRaw),
    milesSource,

    startLatitude,
    startLongitude,

    weather:
      typeof raw.weather === "string" ? raw.weather : null,
    notes:
      typeof raw.notes === "string" ? raw.notes : undefined,

    teenPhoto:
      typeof raw.teenPhoto === "string"
        ? raw.teenPhoto
        : undefined,

    routeCoords: normalizeRouteCoords(raw.routeCoords),
  }
}

function toPersistedDriveEntry(
  entry: DriveEntry
): PersistedDriveEntry {
  return {
    id: entry.id,
    startTime: entry.startTime,
    endTime: entry.endTime,

    totalDurationHours: entry.totalDurationHours,
    dayDurationHours: entry.dayDurationHours,
    nightDurationHours: entry.nightDurationHours,
    unverifiedDurationHours: entry.unverifiedDurationHours,

    verifiedNightDurationHours:
      entry.verifiedNightDurationHours,
    nightCalcMode: entry.nightCalcMode,
    isVerifiedDay: entry.isVerifiedDay,
    needsReview: entry.needsReview,

    dayRangeStartMs: entry.dayRangeStartMs,
    dayRangeEndMs: entry.dayRangeEndMs,
    nightRangeStartMs: entry.nightRangeStartMs,
    nightRangeEndMs: entry.nightRangeEndMs,
    locationEstimated: entry.locationEstimated,

    source: entry.source,

    miles: entry.miles,
    milesSource: entry.milesSource,

    startLatitude: entry.startLatitude,
    startLongitude: entry.startLongitude,

    weather: entry.weather,
    notes: entry.notes,

    hasTeenPhoto:
      !!entry.teenPhoto ||
      (entry as Partial<PersistedDriveEntry>)
        .hasTeenPhoto === true,

    hasRouteCoords:
      !!entry.routeCoords?.length ||
      (entry as Partial<PersistedDriveEntry>)
        .hasRouteCoords === true,
  }
}

async function hydrateBlobFields(
  entries: PersistedDriveEntry[],
  userId: string
): Promise<DriveEntry[]> {
  return Promise.all(
    entries.map(async (entry) => {
      if (!entry.hasTeenPhoto && !entry.hasRouteCoords) {
        return entry as DriveEntry
      }

      try {
        const payload = await loadDriveBlobPayload(
          entry.id,
          userId
        )

        return {
          ...entry,
          teenPhoto: payload?.teenPhoto,
          routeCoords: normalizeRouteCoords(
            payload?.routeCoords
          ),
        }
      } catch {
        // Blob read failures must not remove durable totals.
        return entry as DriveEntry
      }
    })
  )
}

async function loadHistoryFromStorage(): Promise<void> {
  const userId = activeUserId
  const generation = historyGeneration
  const requestId = ++historyLoadId

  const stillCurrent = () =>
    activeUserId === userId &&
    historyGeneration === generation &&
    historyLoadId === requestId

  const commit = (
    entries: DriveEntry[],
    usable = true
  ) => {
    if (!stillCurrent()) return

    historyReady = usable
    driveHistory = entries
    cachedSnapshot = [...entries]
  }

  if (!isBrowser() || !userId) {
    commit([], false)
    return
  }

  const key = getHistoryStorageKey(userId)
  if (!key) return

  try {
    const raw = localStorage.getItem(key)
    const receipts = readNativeReceipts(userId)

    if (!raw) {
      commit([])
      return
    }

    const parsed: unknown = JSON.parse(raw)

    if (!Array.isArray(parsed)) {
      commit([], false)
      return
    }

    const lightweight: PersistedDriveEntry[] = []
    let usable = true

    for (const value of parsed) {
      const normalized = normalizeDriveEntry(value)

      if (!normalized) {
        usable = false
        continue
      }

      if (
        receipts.get(normalized.id)?.status === "deleted"
      ) {
        continue
      }

      const entry = toPersistedDriveEntry(normalized)
      const stored = value as Partial<PersistedDriveEntry>

      // Blob-presence flags survive metadata normalization.
      entry.hasTeenPhoto =
        entry.hasTeenPhoto || stored.hasTeenPhoto === true

      entry.hasRouteCoords =
        entry.hasRouteCoords ||
        stored.hasRouteCoords === true

      lightweight.push(entry)
    }

    const hydrated = await hydrateBlobFields(
      lightweight,
      userId
    )

    commit(hydrated, usable)
  } catch {
    commit([], false)
  }
}

async function saveHistoryToStorage(
  changedEntry?: DriveEntry
): Promise<void> {
  const userId = activeUserId
  const generation = historyGeneration
  const snapshot = driveHistory.map(toPersistedDriveEntry)

  if (!isBrowser() || !userId) return

  const key = getHistoryStorageKey(userId)
  if (!key) return

  const epoch = storageEpoch(userId)

  const payload = changedEntry
    ? {
        teenPhoto: changedEntry.teenPhoto,
        routeCoords: changedEntry.routeCoords?.map(
          (coord) => ({ ...coord })
        ),
      }
    : null

  await queueStorageWrite(async () => {
    if (storageEpoch(userId) !== epoch) return

    try {
      if (changedEntry && payload) {
        const latest =
          activeUserId === userId &&
          historyGeneration === generation
            ? driveHistory.find(
                (entry) => entry.id === changedEntry.id
              )
            : changedEntry

        // Native imports may enrich an entry while this
        // save waits in the queue.
        if (latest) {
          const stored = await loadDriveBlobPayload(
            changedEntry.id,
            userId
          )

          await saveDriveBlobPayload(
            changedEntry.id,
            {
              teenPhoto:
                latest.teenPhoto ??
                stored?.teenPhoto ??
                payload.teenPhoto,
              routeCoords:
                latest.routeCoords ??
                stored?.routeCoords ??
                payload.routeCoords,
            },
            userId
          )
        }
      }

      if (storageEpoch(userId) !== epoch) return

      let latest =
        activeUserId === userId &&
        historyGeneration === generation
          ? driveHistory.map(toPersistedDriveEntry)
          : snapshot

      if (
        activeUserId !== userId ||
        historyGeneration !== generation
      ) {
        // Preserve rows imported after a former account's
        // save was queued.
        const raw = localStorage.getItem(key)
        const saved: unknown = raw ? JSON.parse(raw) : []

        if (!Array.isArray(saved)) {
          throw new Error("Stored history is invalid.")
        }

        const ids = new Set(
          latest.map((entry) => entry.id)
        )

        for (const value of saved) {
          const normalized = normalizeDriveEntry(value)

          if (!normalized) {
            throw new Error("Stored history is invalid.")
          }

          if (!ids.has(normalized.id)) {
            latest.push({
              ...value,
              ...toPersistedDriveEntry({
                ...value,
                ...normalized,
              }),
            })
          }
        }

        const receipts = readNativeReceipts(userId)

        latest = latest.filter(
          (entry) =>
            receipts.get(entry.id)?.status !== "deleted"
        )
      }

      localStorage.setItem(key, JSON.stringify(latest))

      if (
        activeUserId === userId &&
        historyGeneration === generation
      ) {
        cachedSnapshot = [...driveHistory]
        emitDriveHistoryChange()
      }
    } catch {
      // In-memory totals remain available if persistence
      // needs a retry.
    }
  })
}

export async function setActiveDriveUser(
  userId: string | null
): Promise<void> {
  ++historyGeneration
  historyReady = false

  const generation = historyGeneration
  activeUserId = userId
  driveHistory = []
  cachedSnapshot = []
  emitDriveHistoryChange()

  if (!activeUserId) {
    driveHistory = []
    cachedSnapshot = []
    emitDriveHistoryChange()
    return
  }

  // Do not migrate ambiguous legacy global history into
  // a user account on a shared device.
  await loadHistoryFromStorage()

  if (
    activeUserId === userId &&
    historyGeneration === generation
  ) {
    emitDriveHistoryChange()
  }
}

export function resetDriveStore(): void {
  ++historyGeneration
  historyReady = false
  activeUserId = null
  driveHistory = []
  cachedSnapshot = []
  emitDriveHistoryChange()
}

export function getActiveDriveUser(): string | null {
  return activeUserId
}

export function addDriveToHistory(
  entry: DriveEntry
): void {
  if (!activeUserId) return

  const normalized = normalizeDriveEntry(entry)
  if (!normalized) return

  const existingIds = new Set(
    driveHistory.map((drive) => drive.id)
  )

  if (existingIds.has(normalized.id)) return

  driveHistory = [...driveHistory, normalized]
  cachedSnapshot = [...driveHistory]
  emitDriveHistoryChange()

  void saveHistoryToStorage(normalized)
}

export const saveDrive = addDriveToHistory

export function getDriveHistory(): DriveEntry[] {
  return cachedSnapshot
}

export async function updateDriveInHistory(
  updated: DriveEntry
): Promise<DriveEntry> {
  const userId = activeUserId
  const generation = historyGeneration

  if (!isBrowser() || !userId || !historyReady) {
    throw new Error("Account history is not ready.")
  }

  const epoch = storageEpoch(userId)

  return queueStorageWrite(async () => {
    if (
      activeUserId !== userId ||
      historyGeneration !== generation ||
      storageEpoch(userId) !== epoch ||
      !historyReady
    ) {
      throw new Error(
        "Account history changed before saving."
      )
    }

    const existing = driveHistory.find(
      (entry) => entry.id === updated.id
    )

    if (!existing) {
      throw new Error(
        "This drive entry no longer exists."
      )
    }

    const normalized = normalizeDriveEntry({
      ...existing,
      ...updated,
      teenPhoto: existing.teenPhoto,
      routeCoords: existing.routeCoords,
    })

    if (!normalized) {
      throw new Error(
        "The edited drive entry is invalid."
      )
    }

    const saved: DriveEntry = {
      ...existing,
      ...normalized,
    }

    const next = driveHistory.map((entry) =>
      entry.id === saved.id ? saved : entry
    )

    const key = getHistoryStorageKey(userId)

    if (!key) {
      throw new Error(
        "An account history key is required."
      )
    }

    // Persist metadata before publishing the edit.
    // Existing route and photo blobs remain untouched.
    localStorage.setItem(
      key,
      JSON.stringify(next.map(toPersistedDriveEntry))
    )

    ++historyLoadId
    driveHistory = next
    cachedSnapshot = [...next]
    emitDriveHistoryChange()

    return saved
  })
}

export function replaceDriveHistory(
  next: DriveEntry[]
): void {
  if (!activeUserId) {
    driveHistory = []
    cachedSnapshot = []
    emitDriveHistoryChange()
    return
  }

  const normalizedNext = next
    .map(normalizeDriveEntry)
    .filter(
      (entry): entry is DriveEntry => entry !== null
    )
    .sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    )

  const keptIds = new Set(
    normalizedNext.map((entry) => entry.id)
  )

  try {
    recordDeletedNativeIds(
      activeUserId,
      driveHistory
        .filter((entry) => !keptIds.has(entry.id))
        .map((entry) => entry.id)
    )
  } catch (error) {
    console.error(
      "History replacement could not record deletions safely.",
      error
    )
    return
  }

  driveHistory = normalizedNext
  cachedSnapshot = [...driveHistory]
  emitDriveHistoryChange()

  void saveHistoryToStorage()
}

/**
 * Awaited account cleanup. Invalidates old writes
 * without touching another account.
 */
export async function deleteDriveHistoryForUser(
  userId: string
): Promise<void> {
  if (!userId.trim()) {
    throw new Error(
      "A user ID is required for history cleanup."
    )
  }

  if (!isBrowser()) {
    throw new Error(
      "Local history storage is unavailable."
    )
  }

  storageEpochs.set(userId, storageEpoch(userId) + 1)

  if (activeUserId === userId) {
    ++historyGeneration
    ++historyLoadId
    historyReady = false
    driveHistory = []
    cachedSnapshot = []
    emitDriveHistoryChange()
  }

  const key = getHistoryStorageKey(userId)

  if (!key) {
    throw new Error(
      "An account history key is required."
    )
  }

  const cleanupGeneration = historyGeneration

  await queueStorageWrite(async () => {
    localStorage.removeItem(key)
    await deleteAllDriveBlobPayloadsForUser(userId)
    localStorage.removeItem(receiptKey(userId))
  })

  if (
    activeUserId === userId &&
    historyGeneration === cleanupGeneration
  ) {
    historyReady = true
  }
}

export function clearDriveHistory(options?: {
  removePersistedData?: boolean
}): void {
  const userId = activeUserId

  try {
    if (userId && isBrowser()) {
      recordDeletedNativeIds(
        userId,
        driveHistory.map((entry) => entry.id)
      )
    }
  } catch (error) {
    console.error(
      "History deletion could not be recorded safely.",
      error
    )
    return
  }

  ++historyGeneration

  if (userId) {
    storageEpochs.set(
      userId,
      storageEpoch(userId) + 1
    )
  }

  driveHistory = []
  cachedSnapshot = []
  emitDriveHistoryChange()

  if (
    !options?.removePersistedData ||
    !userId ||
    !isBrowser()
  ) {
    void saveHistoryToStorage()
    return
  }

  const key = getHistoryStorageKey(userId)

  if (key) {
    try {
      localStorage.removeItem(key)
    } catch {
      // Keep in-memory state cleared even if removal fails.
    }
  }

  void queueStorageWrite(() =>
    deleteAllDriveBlobPayloadsForUser(userId)
  )
}

export function deleteDriveEntry(id: string): void {
  const userId = activeUserId
  if (!userId) return

  try {
    recordDeletedNativeIds(userId, [id])
  } catch (error) {
    console.error(
      "Drive deletion could not be recorded safely.",
      error
    )
    return
  }

  driveHistory = driveHistory.filter(
    (entry) => entry.id !== id
  )

  cachedSnapshot = [...driveHistory]
  emitDriveHistoryChange()

  void queueStorageWrite(() =>
    deleteDriveBlobPayload(id, userId)
  )

  void saveHistoryToStorage()
}

function subscribeHistory(
  listener: () => void
): () => void {
  if (typeof window === "undefined") {
    return () => {}
  }

  const onCustomEvent = () => listener()

  const onStorageEvent = (event: StorageEvent) => {
    const activeKey = getHistoryStorageKey(activeUserId)

    if (
      event.key &&
      activeKey &&
      event.key === activeKey
    ) {
      void loadHistoryFromStorage().then(listener)
    }
  }

  window.addEventListener(
    DRIVE_HISTORY_EVENT,
    onCustomEvent
  )
  window.addEventListener("storage", onStorageEvent)

  return () => {
    window.removeEventListener(
      DRIVE_HISTORY_EVENT,
      onCustomEvent
    )
    window.removeEventListener(
      "storage",
      onStorageEvent
    )
  }
}

export function useDriveHistory(): DriveEntry[] {
  return useSyncExternalStore(
    subscribeHistory,
    getDriveHistory,
    getDriveHistory
  )
}