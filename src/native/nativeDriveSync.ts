import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { auth } from '../firebase'
import Drive, { getDriveErrorCode, mapFinalizedDriveToEntry } from './drive'
import type { NativeFinalizedDriveCursor } from './drive'
import { getNativeHistoryContext, nativeHistoryContextIsCurrent,
  getNativeImportStatus, saveNativeDriveToHistory } from '../state/driveStore'
import { useActiveDriveStore } from '../state/activeDriveStore'

let generation = 0
let revision = 0
let accountUid: string | null = null
let foreground = true
let timer: ReturnType<typeof setInterval> | null = null
let removeAppListener: (() => void) | null = null
let removeVisibilityListener: (() => void) | null = null
let inFlight: Promise<void> | null = null
let refreshRequested = false
let lastReadAt = 0
let importInFlight: Promise<void> | null = null
let importCursor: NativeFinalizedDriveCursor | null = null
let importRequested = true
let lastImportAttemptAt = -Infinity
const IMPORT_INTERVAL_MS = 30_000

/** Background history reconciliation is independent of the current screen. */
export function refreshNativeFinalizedHistory(force = false): Promise<void> {
  if (force) importRequested = true
  if (!Capacitor.isNativePlatform() || !accountUid || !foreground) return Promise.resolve()
  const store = useActiveDriveStore.getState()
  // Route queries must not compete with an active recording or command.
  if (store.nativeCommandCount > 0 || store.nativeStats?.state === 'ACTIVE' ||
      store.nativeStats?.state === 'STOPPING') return Promise.resolve()
  if (importInFlight) return importInFlight
  if (!importRequested && now() - lastImportAttemptAt < IMPORT_INTERVAL_MS) return Promise.resolve()
  const token = generation
  const userId = accountUid
  const task = (async () => {
    try {
      const context = getNativeHistoryContext(userId)
      const current = () => accountIsCurrent(token, userId) && foreground &&
        nativeHistoryContextIsCurrent(context)
      importRequested = false
      lastImportAttemptAt = now()
      let cursor = importCursor
      // Bound each pass; continue remaining pages on a later timer tick.
      for (let pageNumber = 0; pageNumber < 2; pageNumber++) {
        if (!current()) return
        const page = await Drive.listFinalizedDrives({ userId, cursor, limit: 25 })
        if (!current()) return
        for (const finalized of page.drives) {
          if (!current()) return
          if (useActiveDriveStore.getState().nativeCommandCount > 0 ||
              useActiveDriveStore.getState().nativeStats?.state === 'ACTIVE') return
          if (getNativeImportStatus(context, finalized.driveId) !== 'pending') continue
          let routeCoords: Awaited<ReturnType<typeof Drive.getDriveRoute>>['routeCoords'] = []
          let routeComplete = finalized.pointCount === 0
          if (!routeComplete) {
            try {
              const route = await Drive.getDriveRoute({ userId, driveId: finalized.driveId, maxPoints: 1_000 })
              if (!current()) return
              routeCoords = route.routeCoords
              routeComplete = true
            } catch (error) {
              if (!current()) return
              console.warn('[Drive] Saved route import will be retried.', error)
            }
          }
          if (!current()) return
          await saveNativeDriveToHistory(mapFinalizedDriveToEntry(finalized, {
            weather: null, startCoord: routeCoords[0] ?? null, routeCoords, liveMiles: 0,
          }), context, routeComplete)
          if (!current()) return
        }
        cursor = page.nextCursor
        if (!cursor) break
      }
      if (current()) {
        importCursor = cursor
        importRequested = cursor !== null
      }
    } catch (error) {
      if (!accountIsCurrent(token, userId)) return
      importCursor = null
      importRequested = false
      lastImportAttemptAt = now()
      // Native rows remain available; a storage failure is never a recording error.
      console.warn('[Drive] Native history import will be retried.', error)
    }
  })()
  importInFlight = task
  void task.then(() => { if (importInFlight === task) importInFlight = null })
  return task
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : 0
}

function accountIsCurrent(token: number, userId: string): boolean {
  return generation === token && accountUid === userId && auth.currentUser?.uid === userId
}

/** Reads native evidence only; it never starts, resumes, or finalizes a drive. */
export function refreshNativeDriveState(): Promise<void> {
  if (!Capacitor.isNativePlatform() || !accountUid || !foreground) {
    return Promise.resolve()
  }
  refreshRequested = true
  if (inFlight) return inFlight

  const token = generation
  const userId = accountUid
  const task = (async () => {
    // Coalesce callers and bound a burst to two reads. Later ticks retry.
    for (let attempt = 0; attempt < 2 && refreshRequested; attempt++) {
      if (!accountIsCurrent(token, userId) || !foreground) return
      refreshRequested = false
      const readRevision = revision
      try {
        const stats = await Drive.getLiveStats({ userId })
        if (!accountIsCurrent(token, userId) || !foreground || revision !== readRevision) continue
        lastReadAt = now()
        const previous = useActiveDriveStore.getState().nativeStats
        useActiveDriveStore.getState().applyNativeStats(stats, userId)
        if (stats.state === 'NONE' && previous?.state !== 'NONE') importRequested = true
        void refreshNativeFinalizedHistory()
      } catch (error) {
        if (!accountIsCurrent(token, userId) || !foreground || revision !== readRevision) continue
        const code = getDriveErrorCode(error)
        const store = useActiveDriveStore.getState()
        if (code === 'OWNER_MISMATCH' || code === 'OWNER_UNKNOWN' || code === 'AUTH_REQUIRED') {
          store.hardReset()
          store.setNativeReadError(
            'An unfinished drive cannot be accessed by this account. Use its account or notification Stop.'
          )
        } else {
          store.setNativeReadError('Native drive totals need a refresh. Recording state has not been confirmed.')
        }
        console.warn('[Drive] Native live-state read failed.', error)
      }
    }
  })()
  inFlight = task
  void task.finally(() => {
    if (inFlight === task) inFlight = null
  })
  return task
}

/** Discards reads taken across a command and reconciles its actual outcome. */
export async function runNativeDriveCommand<T>(command: () => Promise<T>): Promise<T> {
  const userId = auth.currentUser?.uid
  if (!userId) throw new Error('Sign in before changing a native drive.')
  ++revision
  useActiveDriveStore.getState().beginNativeCommand()
  try {
    const result = await command()
    if (auth.currentUser?.uid !== userId) {
      throw new Error('The account changed while the drive command was running.')
    }
    return result
  } finally {
    ++revision
    useActiveDriveStore.getState().endNativeCommand()
    await refreshNativeDriveState()
    void refreshNativeFinalizedHistory(true)
  }
}

export function stopNativeDriveSync(): void {
  ++generation
  ++revision
  accountUid = null
  refreshRequested = false
  importCursor = null
  importRequested = true
  lastImportAttemptAt = -Infinity
  if (timer !== null) clearInterval(timer)
  timer = null
  removeAppListener?.()
  removeAppListener = null
  removeVisibilityListener?.()
  removeVisibilityListener = null
}

/** One reader per authenticated account, independent of the visible screen. */
export function startNativeDriveSync(userId: string): void {
  stopNativeDriveSync()
  if (!Capacitor.isNativePlatform() || auth.currentUser?.uid !== userId) return
  accountUid = userId
  foreground = typeof document === 'undefined' || !document.hidden
  lastReadAt = 0
  const token = generation

  // A previous account's pending read must settle before the new account reads.
  const initial = Promise.all([inFlight, importInFlight])
  void initial.then(() => {
    if (accountIsCurrent(token, userId)) {
      void refreshNativeDriveState()
      void refreshNativeFinalizedHistory(true)
    }
  })
  timer = setInterval(() => {
    if (!foreground || !accountIsCurrent(token, userId)) return
    void refreshNativeFinalizedHistory()
    const idle = useActiveDriveStore.getState().nativeStats?.state === 'NONE'
    if (idle && now() - lastReadAt < 5_000) return
    void refreshNativeDriveState()
  }, 1_000)

  void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
    if (!accountIsCurrent(token, userId)) return
    foreground = isActive
    if (isActive) {
      void refreshNativeDriveState()
      void refreshNativeFinalizedHistory(true)
    }
  }).then((handle) => {
    if (!accountIsCurrent(token, userId)) {
      void handle.remove()
      return
    }
    removeAppListener = () => { void handle.remove() }
  }).catch((error) => {
    console.warn('[Drive] App resume listener could not be registered.', error)
  })

  if (typeof document !== 'undefined') {
    const onVisibility = () => {
      if (!accountIsCurrent(token, userId)) return
      foreground = !document.hidden
      if (foreground) {
        void refreshNativeDriveState()
        void refreshNativeFinalizedHistory(true)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    removeVisibilityListener = () => document.removeEventListener('visibilitychange', onVisibility)
  }
}
