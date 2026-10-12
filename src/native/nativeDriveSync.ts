import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'
import { auth } from '../firebase'
import Drive, { getDriveErrorCode } from './drive'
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
        useActiveDriveStore.getState().applyNativeStats(stats, userId)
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
  }
}

export function stopNativeDriveSync(): void {
  ++generation
  ++revision
  accountUid = null
  refreshRequested = false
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
  const initial = inFlight ?? Promise.resolve()
  void initial.then(() => {
    if (accountIsCurrent(token, userId)) void refreshNativeDriveState()
  })
  timer = setInterval(() => {
    if (!foreground || !accountIsCurrent(token, userId)) return
    const idle = useActiveDriveStore.getState().nativeStats?.state === 'NONE'
    if (idle && now() - lastReadAt < 5_000) return
    void refreshNativeDriveState()
  }, 1_000)

  void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
    if (!accountIsCurrent(token, userId)) return
    foreground = isActive
    if (isActive) void refreshNativeDriveState()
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
      if (foreground) void refreshNativeDriveState()
    }
    document.addEventListener('visibilitychange', onVisibility)
    removeVisibilityListener = () => document.removeEventListener('visibilitychange', onVisibility)
  }
}
