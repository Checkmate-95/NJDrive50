// src/utils/devReset.ts
import { Preferences } from '@capacitor/preferences'
import { auth } from '../firebase'
import { deleteDriveHistoryForUser } from '../state/driveStore'
import { resetActiveDriveStore } from '../state/activeDriveStore'
import { deleteProfileDataForUser } from '../state/profileStore'

const REMEMBER_EMAIL_KEY = 'njdrive50_remembered_email'
let rememberedEmailTail: Promise<void> = Promise.resolve()

function queueRememberedEmail<T>(operation: () => Promise<T>): Promise<T> {
  const next = rememberedEmailTail.then(operation, operation)
  rememberedEmailTail = next.then(() => {}, () => {})
  return next
}

// Login and cleanup share this queue so a delayed cleanup cannot erase
// a different email that Login has just saved.
export async function getRememberedEmail(): Promise<string | null> {
  try {
    return await queueRememberedEmail(async () => {
      const { value } = await Preferences.get({ key: REMEMBER_EMAIL_KEY })
      return value
    })
  } catch { return null }
}

export async function setRememberedEmail(email: string): Promise<void> {
  try {
    await queueRememberedEmail(() => Preferences.set({ key: REMEMBER_EMAIL_KEY, value: email }))
  } catch { /* Remembering an email must not turn a successful login into an error. */ }
}

export async function removeRememberedEmail(): Promise<void> {
  try {
    await queueRememberedEmail(() => Preferences.remove({ key: REMEMBER_EMAIL_KEY }))
  } catch { /* Login remains usable when preference storage is unavailable. */ }
}

/** Native account deletion is acknowledged by the caller before local cleanup. */
export async function clearLocalSessionState(options: {
  userId: string
  email?: string | null
}): Promise<void> {
  const { userId, email } = options
  if (!userId.trim()) throw new Error('A user ID is required for account cleanup.')
  if (auth.currentUser?.uid === userId) resetActiveDriveStore()
  deleteProfileDataForUser(userId)
  await deleteDriveHistoryForUser(userId)
  const normalizedEmail = email?.trim().toLowerCase()
  if (normalizedEmail) {
    await queueRememberedEmail(async () => {
      const { value } = await Preferences.get({ key: REMEMBER_EMAIL_KEY })
      if (value?.trim().toLowerCase() === normalizedEmail) {
        await Preferences.remove({ key: REMEMBER_EMAIL_KEY })
      }
    })
  }
}
