// src/screens/ActiveDriveContent.tsx

import { useCallback, useEffect, useRef, useState } from "react"
import type { Dispatch, SetStateAction } from "react"
import {
  MoonIcon,
  SunIcon,
  QuestionMarkCircleIcon,
} from "@heroicons/react/24/solid"
import { Capacitor } from "@capacitor/core"
import { Geolocation } from "@capacitor/geolocation"

import BackgroundLocationDisclosure from "../components/BackgroundLocationDisclosure"
import { fetchWeather } from "../services/weather"
import Drive, { getDriveErrorCode, getDriveCommandErrorMessage, mapFinalizedDriveToEntry } from "../native/drive"
import { runNativeDriveCommand } from "../native/nativeDriveSync"
import { auth } from "../firebase"
import { createPortal } from "react-dom"

import {
  useActiveDriveStore,
  type RouteCoord,
  UNVERIFIED_GRACE_MS,
} from "../state/activeDriveStore"

import {
  splitDriveBySolar,
  getSolarWindowForDate,
  computeDayNightSplit,
} from "../engine/solarEngine"

import type { Screen } from "../App"
import { saveDrive, getNativeHistoryContext, saveNativeDriveToHistory } from "../state/driveStore"
import type { DriveEntry, NightCalcMode } from "../state/driveStore"

import DriveDashboard from "./DriveDashboard"

type ActiveDriveContentProps = {
  setScreen: Dispatch<SetStateAction<Screen>>
  setCurrentDrive: Dispatch<SetStateAction<DriveEntry | null>>
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "")
const ROUTE_TIMEOUT_MS = 8_000
function requireNativeDriveUserId(): string {
  const userId = auth.currentUser?.uid
  if (!userId) {
    throw Object.assign(new Error("Sign in before starting or changing a native drive."), { code: "AUTH_REQUIRED" })
  }
  return userId
}

function safeNumber(value: unknown): number {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : 0
}

function formatTime(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1_000))
  const hours = Math.floor(totalSeconds / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  const seconds = totalSeconds % 60

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":")
}

function formatHours(hours: number): string {
  return `${Math.max(0, hours).toFixed(2)} hr`
}

// Native lighting values are read-time snapshots, refreshed by native sync.
// Missing evidence must not look like a measured zero.
function formatLightingHours(milliseconds: number | null | undefined): string {
  return typeof milliseconds === "number" && Number.isFinite(milliseconds) && milliseconds >= 0
    ? formatHours(milliseconds / 3_600_000)
    : "--"
}

function sameCoord(
  a: RouteCoord | null | undefined,
  b: RouteCoord | null | undefined
): boolean {
  if (!a || !b) return false
  return a.lat === b.lat && a.lng === b.lng
}

function makeDriveId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }

  return `drive-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function composeAbortSignal(
  external?: AbortSignal,
  timeoutMs = ROUTE_TIMEOUT_MS
): { signal: AbortSignal; cleanup: () => void } {
  const AbortSignalCtor = globalThis.AbortSignal as
    | (typeof AbortSignal & {
        timeout?: (milliseconds: number) => AbortSignal
        any?: (signals: AbortSignal[]) => AbortSignal
      })
    | undefined

  if (
    AbortSignalCtor &&
    typeof AbortSignalCtor.timeout === "function" &&
    typeof AbortSignalCtor.any === "function"
  ) {
    const timeoutSignal = AbortSignalCtor.timeout(timeoutMs)

    return {
      signal: external
        ? AbortSignalCtor.any([external, timeoutSignal])
        : timeoutSignal,
      cleanup: () => {},
    }
  }

  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs)

  const abortHandler = () => controller.abort()
  external?.addEventListener("abort", abortHandler, { once: true })

  return {
    signal: controller.signal,
    cleanup: () => {
      globalThis.clearTimeout(timeoutId)
      external?.removeEventListener("abort", abortHandler)
    },
  }
}

async function getAccurateMileage(
  start: RouteCoord,
  end: RouteCoord,
  signal?: AbortSignal
): Promise<number | null> {
  if (!API_BASE_URL) return null

  try {
    const { signal: requestSignal, cleanup } = composeAbortSignal(signal)

    try {
      const response = await fetch(`${API_BASE_URL}/computeRoutes`, {

        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: requestSignal,
        body: JSON.stringify({
          origin: {
            location: {
              latLng: {
                latitude: start.lat,
                longitude: start.lng,
              },
            },
          },
          destination: {
            location: {
              latLng: {
                latitude: end.lat,
                longitude: end.lng,
              },
            },
          },
          travelMode: "DRIVE",
          routingPreference: "TRAFFIC_AWARE",
          units: "IMPERIAL",
        }),
      })

      if (!response.ok) return null

      const data = await response.json()
      const meters = data?.routes?.[0]?.distanceMeters

      if (typeof meters !== "number" || !Number.isFinite(meters)) {
        return null
      }

      return meters / 1609.34
    } finally {
      cleanup()
    }
  } catch {
    return null
  }
}

const NOTIFICATIONS_DISABLED_MESSAGE =
  "Enable NJDrive50 notifications and its Drive Recording channel in Android settings, then tap Start again."

async function ensureNativeNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false

  const status = await Drive.checkNotificationPermissions()
  if (status.display === "granted") {
    // App-level or channel settings may still block the notification.
    return status.enabled
  }

  const requested = await Drive.requestNotificationPermissions()
  return requested.display === "granted" && requested.enabled
}


function ActiveDriveContent({
  setScreen,
  setCurrentDrive,
}: ActiveDriveContentProps) {
  const [locationError, setLocationError] = useState<string | null>(null)
  const [notificationSettingsNeeded, setNotificationSettingsNeeded] = useState(false)
  const [openingNotificationSettings, setOpeningNotificationSettings] = useState(false)
  const [liveWatchError, setLiveWatchError] = useState<string | null>(null)
  const [showStopConfirm, setShowStopConfirm] = useState(false)
  const [isPreparingStop, setIsPreparingStop] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showDisclosure, setShowDisclosure] = useState(false)
  const [isStartingDrive, setIsStartingDrive] = useState(false)

  const permissionRequestRef = useRef(false)
  const mountedRef = useRef(true)
  const liveWatchIdRef = useRef<string | null>(null)
  const frozenSnapshotRef = useRef<Promise<DriveEntry | null> | null>(null)
  const snapshotAbortRef = useRef<AbortController | null>(null)
  const wasRunningBeforeStopRef = useRef(false)
  const locationRequestRef = useRef<Promise<RouteCoord | null> | null>(null)
  const stopConfirmRef = useRef<HTMLDivElement | null>(null)
  const driveActionTokenRef = useRef(0)

  const {
    session,
    nativeStats,
    nativeReadError,
    startDrive,
    pauseDrive,
    resumeDrive,
    hardReset,
    tick,
    setWeather,
    setOutsideTemp,
  } = useActiveDriveStore()

  // Keep driveId in the persisted session so navigation and remounting
  // preserve the target for pause, resume, and stop commands.
  const driveId = session.driveId

  const clearLiveWatch = useCallback(() => {
  if (liveWatchIdRef.current === null) return

  const id = liveWatchIdRef.current
  liveWatchIdRef.current = null

  void Geolocation.clearWatch({ id }).catch((error) => {
    console.warn("[LiveWatch] Failed to clear:", error)
  })
}, [])

  const clearRuntimeLoops = useCallback(() => {
    driveActionTokenRef.current += 1
    clearLiveWatch()
  }, [clearLiveWatch])

  const getCurrentLocation = useCallback(async (): Promise<RouteCoord | null> => {
    if (locationRequestRef.current) {
      return locationRequestRef.current
    }

    const locationPromise = (async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          const permission = await Geolocation.checkPermissions()

          const granted =
            permission.location === "granted" ||
            permission.coarseLocation === "granted"

          if (!granted) {
            console.warn("Location permission missing; returning null.")
            return null
          }

          const position = await Geolocation.getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 15_000,
            maximumAge: 5_000,
          })

          const { latitude: lat, longitude: lng } = position.coords

          if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < -90 ||
            lat > 90 ||
            lng < -180 ||
            lng > 180
          ) {
            return null
          }

          return {
            lat,
            lng,
            at:
              typeof position.timestamp === "number" &&
              Number.isFinite(position.timestamp)
                ? position.timestamp
                : Date.now(),
            accuracy:
              typeof position.coords.accuracy === "number" &&
              Number.isFinite(position.coords.accuracy)
                ? position.coords.accuracy
                : null,
            heading:
              typeof position.coords.heading === "number" &&
              Number.isFinite(position.coords.heading)
                ? position.coords.heading
                : null,
            gpsSpeedMps:
              typeof position.coords.speed === "number" &&
              Number.isFinite(position.coords.speed)
                ? position.coords.speed
                : null,
          }
        }

        if (!navigator.geolocation) return null

        return await new Promise<RouteCoord | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const { latitude: lat, longitude: lng } = position.coords

              if (
                !Number.isFinite(lat) ||
                !Number.isFinite(lng) ||
                lat < -90 ||
                lat > 90 ||
                lng < -180 ||
                lng > 180
              ) {
                resolve(null)
                return
              }

              resolve({
                lat,
                lng,
                at:
                  typeof position.timestamp === "number" &&
                  Number.isFinite(position.timestamp)
                    ? position.timestamp
                    : Date.now(),
                accuracy:
                  typeof position.coords.accuracy === "number" &&
                  Number.isFinite(position.coords.accuracy)
                    ? position.coords.accuracy
                    : null,
                heading:
                  typeof position.coords.heading === "number" &&
                  Number.isFinite(position.coords.heading)
                    ? position.coords.heading
                    : null,
                gpsSpeedMps:
                  typeof position.coords.speed === "number" &&
                  Number.isFinite(position.coords.speed)
                    ? position.coords.speed
                    : null,
              })
            },
            () => resolve(null),
            {
              enableHighAccuracy: true,
              timeout: 15_000,
              maximumAge: 5_000,
            }
          )
        })
      } catch {
        return null
      } finally {
        locationRequestRef.current = null
      }
    })()

    locationRequestRef.current = locationPromise
    return locationPromise
  }, [])

  const getTotalActiveMs = useCallback(() =>
    useActiveDriveStore.getState().getActiveDurationMs() ?? 0,
  [])

  const buildDriveSnapshot = useCallback(
    async (options?: {
      signal?: AbortSignal
    }): Promise<DriveEntry | null> => {
      const snapshotTime = Date.now()
      const stateBeforeSnapshot = useActiveDriveStore.getState()

      if (!stateBeforeSnapshot.session.startTime) return null

      if (stateBeforeSnapshot.session.isRunning) {
        stateBeforeSnapshot.tick(undefined, snapshotTime)
      }

      const freshState = useActiveDriveStore.getState()
      const fresh = freshState.session
      const savedStartTime = fresh.startTime

      if (!savedStartTime) return null

      const currentEndCoord = await getCurrentLocation()

      if (options?.signal?.aborted) return null

      const totalActiveMs =
        fresh.dayMs + fresh.nightMs + fresh.unverifiedMs

      if (totalActiveMs <= 0) return null

      let miles = safeNumber(fresh.liveMiles)
      let milesSource: DriveEntry["milesSource"] = "gps-accumulated"

      if (fresh.startCoord && currentEndCoord) {
        const routeMiles = await getAccurateMileage(
          fresh.startCoord,
          currentEndCoord,
          options?.signal
        )

        if (options?.signal?.aborted) return null

        if (routeMiles !== null) {
          miles = routeMiles
          milesSource = "routes-api"
        }
      }

      const routeCoords = Array.isArray(fresh.routeTrail)
        ? [...fresh.routeTrail]
        : []

      const lastRouteCoord = routeCoords.at(-1) ?? null

      if (currentEndCoord && !sameCoord(lastRouteCoord, currentEndCoord)) {
        routeCoords.push(currentEndCoord)
      }

      const effectiveUnverifiedMs =
        fresh.unverifiedMs > UNVERIFIED_GRACE_MS
          ? fresh.unverifiedMs
          : 0

      const hasUnverifiedTime = effectiveUnverifiedMs > 0
      const hasSolarData = fresh.dayMs + fresh.nightMs > 0

      const nightCalcMode: NightCalcMode =
        hasSolarData && !hasUnverifiedTime ? "solar" : "unverified"

      let dayRangeStartMs: number | null = null
      let dayRangeEndMs: number | null = null
      let nightRangeStartMs: number | null = null
      let nightRangeEndMs: number | null = null

      const rangeCoord = fresh.startCoord ?? currentEndCoord

      if (rangeCoord) {
        const segments = splitDriveBySolar(
          new Date(savedStartTime),
          new Date(snapshotTime),
          (d: Date) => getSolarWindowForDate(rangeCoord.lat, rangeCoord.lng, d)
        )

        dayRangeStartMs = segments.dayStartMs
        dayRangeEndMs = segments.dayEndMs
        nightRangeStartMs = segments.nightStartMs
        nightRangeEndMs = segments.nightEndMs
      }

      const locationEstimated = !fresh.startCoord

      const fullyVerified = fresh.unverifiedMs <= UNVERIFIED_GRACE_MS
      let finalNightHours = fresh.nightMs / 3_600_000

      if (fullyVerified && rangeCoord) {
        const split = computeDayNightSplit(
          new Date(savedStartTime),
          new Date(snapshotTime),
          (d: Date) => getSolarWindowForDate(rangeCoord.lat, rangeCoord.lng, d)
        )

        if (split.mode === "solar") {
          finalNightHours = split.nightHours
        }
      }

      return {
        id: fresh.driveId ?? makeDriveId(),
        startTime: new Date(savedStartTime).toISOString(),
        endTime: new Date(snapshotTime).toISOString(),

        totalDurationHours: totalActiveMs / 3_600_000,
        dayDurationHours: fresh.dayMs / 3_600_000,
        nightDurationHours: finalNightHours,
        unverifiedDurationHours: effectiveUnverifiedMs / 3_600_000,

        verifiedNightDurationHours: fresh.nightMs / 3_600_000,

        nightCalcMode,

        isVerifiedDay:
          !hasUnverifiedTime &&
          fresh.dayMs > 0 &&
          fresh.nightMs === 0,

        dayRangeStartMs,
        dayRangeEndMs,
        nightRangeStartMs,
        nightRangeEndMs,
        locationEstimated,

        source: "timer",
        miles: safeNumber(miles),
        milesSource,
        weather: fresh.weather,
        routeCoords,
        startLatitude: fresh.startCoord?.lat ?? null,
        startLongitude: fresh.startCoord?.lng ?? null,
      }
    },
    [getCurrentLocation]
  )

  const createFrozenSnapshot = useCallback(() => {
    snapshotAbortRef.current?.abort()
    if (Capacitor.isNativePlatform()) {
      // Android saves native totals and routes. Do not request a JS GPS
      // fix or a Routes API calculation while preparing or saving Stop.
      snapshotAbortRef.current = null
      const snapshotPromise = Promise.resolve<DriveEntry | null>(null)
      frozenSnapshotRef.current = snapshotPromise
      return snapshotPromise
    }
    const controller = new AbortController()
    snapshotAbortRef.current = controller
    const snapshotPromise = buildDriveSnapshot({ signal: controller.signal })
    frozenSnapshotRef.current = snapshotPromise
    return snapshotPromise
  }, [buildDriveSnapshot])

  const [displayedMs, setDisplayedMs] = useState(() => getTotalActiveMs())

  useEffect(() => {
  mountedRef.current = true

  return () => {
    mountedRef.current = false
    snapshotAbortRef.current?.abort()
    driveActionTokenRef.current += 1
    clearLiveWatch()
  }
}, [clearLiveWatch])

  useEffect(() => {
    const intervalId = globalThis.setInterval(() => {
      setDisplayedMs(getTotalActiveMs())
    }, 500)

    return () => globalThis.clearInterval(intervalId)
  }, [getTotalActiveMs])


      // Continuous live GPS stream for the on-screen dashboard.
  //
  // The native Drive plugin remains the source of truth for the saved drive.
  // This watch only keeps speed, heading, and provisional solar status
  // responsive while Active Drive is visible and running.
  useEffect(() => {
    setLiveWatchError(null)
    if (!session.isRunning) return

    let cancelled = false
    let lastAcceptedPositionTimestamp = 0

    const startLiveWatch = async () => {
      try {
        if (Capacitor.isNativePlatform()) {
          const permission = await Geolocation.checkPermissions()

          const granted =
            permission.location === "granted" ||
            permission.coarseLocation === "granted"

          if (!granted) {
            if (!cancelled && mountedRef.current) {
              setLiveWatchError(
                "Location access is needed to verify sunlight and darkness hours."
              )
            }
            return
          }
        }

        const id = await Geolocation.watchPosition(
          {
            enableHighAccuracy: true,

            // Android / Capacitor Geolocation v8:
            // request a live location update every second.
            interval: 1_000,

            // Android only: permit callbacks up to twice per second.
            minimumUpdateInterval: 500,

            // Allow temporary weak GPS signal without immediately failing.
            timeout: 10_000,

            // Do not begin with a stale cached location.
            maximumAge: 0,
          },
          (position, error) => {
            if (cancelled || !mountedRef.current) return

            if (error || !position) {
              setLiveWatchError(
                "Location updates are unavailable. Time will remain unverified until location returns."
              )
              return
            }

            const { latitude: lat, longitude: lng, accuracy, heading, speed } =
              position.coords

            if (
              !Number.isFinite(lat) ||
              !Number.isFinite(lng) ||
              lat < -90 ||
              lat > 90 ||
              lng < -180 ||
              lng > 180
            ) {
              return
            }

            const positionTimestamp =
              typeof position.timestamp === "number" &&
              Number.isFinite(position.timestamp)
                ? position.timestamp
                : Date.now()

            // Never turn a repeated/older callback into a new movement sample.
            if (positionTimestamp <= lastAcceptedPositionTimestamp) {
              if (import.meta.env.DEV) {
                console.debug("[LiveWatch] Ignored non-newer position", {
                  positionTimestamp,
                  lastAcceptedPositionTimestamp,
                })
              }
              return
            }

            lastAcceptedPositionTimestamp = positionTimestamp

            if (import.meta.env.DEV) {
              console.debug("[LiveWatch]", {
                receivedAt: Date.now(),
                positionTimestamp,
                sampleAgeMs: Date.now() - positionTimestamp,
                lat,
                lng,
                accuracy,
                rawSpeedMps: speed,
                rawSpeedMph:
                  typeof speed === "number" && Number.isFinite(speed)
                    ? speed * 2.236936
                    : null,
                heading,
              })
            }

            setLiveWatchError(null)

            tick(
              {
                lat,
                lng,
                at: positionTimestamp,
                accuracy:
                  typeof accuracy === "number" && Number.isFinite(accuracy)
                    ? accuracy
                    : null,
                heading:
                  typeof heading === "number" && Number.isFinite(heading)
                    ? heading
                    : null,
                gpsSpeedMps:
                  typeof speed === "number" && Number.isFinite(speed)
                    ? speed
                    : null,
              },
              Date.now()
            )
          }
        )

        // The screen may have stopped/unmounted while the native watch was
        // being created. Do not leave a watch running in that case.
        if (cancelled) {
          void Geolocation.clearWatch({ id }).catch(() => {})
          return
        }

        liveWatchIdRef.current = id
      } catch (error) {
        console.warn("[LiveWatch] Failed to start:", error)

        if (!cancelled && mountedRef.current) {
          setLiveWatchError(
            "Location updates are unavailable. Time will remain unverified until location returns."
          )
        }
      }
    }

    void startLiveWatch()

    return () => {
      cancelled = true
      clearLiveWatch()
    }
  }, [clearLiveWatch, session.isRunning, tick])

  useEffect(() => {
    if (!session.isRunning) return

    let cancelled = false

    const refreshOutsideTemp = async () => {
      const coord = await getCurrentLocation()

      if (!coord || cancelled) return

      const weather = await fetchWeather(coord.lat, coord.lng)

      if (cancelled || weather.tempF === null) return

      setOutsideTemp(weather.tempF, weather.updatedAt)
    }

    void refreshOutsideTemp()

    const weatherId = globalThis.setInterval(() => {
      void refreshOutsideTemp()
    }, 5 * 60_000)

    return () => {
      cancelled = true
      globalThis.clearInterval(weatherId)
    }
  }, [getCurrentLocation, session.isRunning, setOutsideTemp])

  useEffect(() => {
    return () => {
      clearRuntimeLoops()
    }
  }, [clearRuntimeLoops])

   useEffect(() => {
    if (showStopConfirm) {
      stopConfirmRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      })
    }
  }, [showStopConfirm])

  // ADD THIS:
  useEffect(() => {
    if (showDisclosure) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [showDisclosure])

  const [isMaximized, setIsMaximized] = useState(false)

  const isRunning = session.isRunning
  const hasActiveDrive = session.isActive
  const isNight = session.currentMode === "night"
  const isSolarUnverified = session.currentMode === "unverified"
  const formattedElapsed = nativeStats?.activeDurationMs === null
    ? "--:--:--"
    : formatTime(displayedMs)
  const displayedMiles = nativeStats?.distanceMeters === null ? null : session.liveMiles
  // Native recording health comes from the service, independently of this
  // screen's optional speed/heading watcher. Watch success cannot clear an
  // unrelated command error, and watch failure cannot label native time unverified.
  const displayedError = locationError ?? nativeReadError ?? nativeStats?.errorMessage ??
    (Capacitor.isNativePlatform() ? null : liveWatchError)

  const currentSpeed = session.currentSpeed

  const onMaximize = () => setIsMaximized(true)
  const onMinimize = () => setIsMaximized(false)

  const lightingLabel = isSolarUnverified
    ? "Lighting unverified"
    : isNight
      ? "Night driving"
      : "Day driving"

  const cappedAndUnresumable =
    hasActiveDrive && !isRunning && session.exceededMaxDuration

  const saveDisabled =
    !hasActiveDrive ||
    displayedMs < 10_000 ||
    isSaving ||
    isPreparingStop

  const beginDriveSession = useCallback(async () => {
    if (isStartingDrive) return

    const actionToken = driveActionTokenRef.current + 1
    driveActionTokenRef.current = actionToken
    setIsStartingDrive(true)

    try {
      const now = Date.now()
      const newDriveId = makeDriveId()
      setLocationError(null)
      setShowStopConfirm(false)

      if (Capacitor.isNativePlatform()) {
        await runNativeDriveCommand(() => Drive.startDrive({
          driveId: newDriveId,
          userId: requireNativeDriveUserId(),
        }))
      } else {
        startDrive(now, null, { driveId: newDriveId })
      }

      const coord = await getCurrentLocation()

      if (
        !mountedRef.current ||
        driveActionTokenRef.current !== actionToken
      ) {
        return
      }

      if (!coord) {
        // This optional screen lookup does not report native service health.
        if (!Capacitor.isNativePlatform()) {
          setLocationError(
            "Location access is needed to verify sunlight and darkness hours."
          )
        }
        return
      }

      setLocationError(null)
      tick(coord, Date.now())
    } catch (error) {
      console.warn("[Drive] Start was not confirmed.", error)
      if (mountedRef.current && driveActionTokenRef.current === actionToken) {
        setLocationError(getDriveCommandErrorMessage(error, "start"))
      }
    } finally {
      if (
        mountedRef.current &&
        driveActionTokenRef.current === actionToken
      ) {
        setIsStartingDrive(false)
      }
    }
  }, [getCurrentLocation, isStartingDrive, startDrive, tick])

  const startNewDrive = async () => {
    if (isStartingDrive || permissionRequestRef.current) return
    permissionRequestRef.current = true
    const requestUserId = auth.currentUser?.uid ?? null
    const actionToken = ++driveActionTokenRef.current
    const isCurrent = () => mountedRef.current &&
      driveActionTokenRef.current === actionToken &&
      (auth.currentUser?.uid ?? null) === requestUserId

    try {
      setNotificationSettingsNeeded(false)
      if (Capacitor.isNativePlatform()) {
        requireNativeDriveUserId()
        const permission = await Geolocation.checkPermissions()
        if (!isCurrent()) return

        if (permission.location !== "granted" && permission.coarseLocation !== "granted") {
          setShowDisclosure(true)
          return
        }

        const notificationsAllowed = await ensureNativeNotificationPermission()
        if (!isCurrent()) return
        setNotificationSettingsNeeded(!notificationsAllowed)
        if (!notificationsAllowed) {
          setLocationError(NOTIFICATIONS_DISABLED_MESSAGE)
          return
        }
      }

      if (!isCurrent() || useActiveDriveStore.getState().session.isActive) return
      await beginDriveSession()
    } catch (error) {
      console.warn("[Drive] Start permission checks failed.", error)
      if (isCurrent()) setLocationError(getDriveCommandErrorMessage(error, "start"))
    } finally {
      permissionRequestRef.current = false
    }
  }

  const openNotificationSettings = async () => {
    if (openingNotificationSettings || !Capacitor.isNativePlatform()) return
    const requestUserId = auth.currentUser?.uid ?? null
    setOpeningNotificationSettings(true)
    try {
      const result = await Drive.openNotificationSettings()
      if (!result.opened) throw Object.assign(new Error("Settings unavailable"), { code: "SETTINGS_UNAVAILABLE" })
    } catch (error) {
      console.warn("[Drive] Notification settings could not be opened.", error)
      if (mountedRef.current && (auth.currentUser?.uid ?? null) === requestUserId) {
        setLocationError(getDriveCommandErrorMessage({ code: "SETTINGS_UNAVAILABLE" }, "start"))
      }
    } finally {
      if (mountedRef.current) setOpeningNotificationSettings(false)
    }
  }

  const continueLocationDisclosure = async () => {
    if (isStartingDrive || permissionRequestRef.current) return
    permissionRequestRef.current = true
    const requestUserId = auth.currentUser?.uid ?? null
    const actionToken = ++driveActionTokenRef.current
    const isCurrent = () => mountedRef.current &&
      driveActionTokenRef.current === actionToken &&
      (auth.currentUser?.uid ?? null) === requestUserId
    setShowDisclosure(false)
    setNotificationSettingsNeeded(false)
    try {
      requireNativeDriveUserId()
      const requested = await Geolocation.requestPermissions()
      if (!isCurrent()) return
      if (requested.location !== "granted" && requested.coarseLocation !== "granted") {
        setLocationError("Location access is needed to start and verify a drive.")
        return
      }
      const notificationsAllowed = await ensureNativeNotificationPermission()
      if (!isCurrent()) return
      setNotificationSettingsNeeded(!notificationsAllowed)
      setLocationError(notificationsAllowed ? null : NOTIFICATIONS_DISABLED_MESSAGE)
      // Permission approval never starts a drive. The user taps Start again.
    } catch (error) {
      console.warn("[Drive] Permission request failed.", error)
      if (isCurrent()) setLocationError(getDriveCommandErrorMessage(error, "start"))
    } finally {
      permissionRequestRef.current = false
    }
  }

  const resumeCurrentDrive = async () => {
    if (isStartingDrive) return
    const actionToken = ++driveActionTokenRef.current
    setIsStartingDrive(true)
    setLocationError(null)
    setShowStopConfirm(false)

    try {
      if (Capacitor.isNativePlatform()) {
        if (!driveId) throw new Error("Resolve this unfinished drive using notification Stop.")
        await runNativeDriveCommand(async () => {
          const userId = requireNativeDriveUserId()
          if (useActiveDriveStore.getState().nativeStats?.source === "ROOM") {
            // Binding saved evidence happens only after explicit Resume.
            try {
              return await Drive.startDrive({ driveId, userId })
            } catch (error) {
              if (getDriveErrorCode(error) !== "DRIVE_PAUSED") throw error
            }
          }
          return Drive.resumeDrive({ driveId, userId })
        })
      } else {
        resumeDrive(Date.now())
      }
      const coord = await getCurrentLocation()
      if (
        mountedRef.current && driveActionTokenRef.current === actionToken && coord
      ) tick(coord, Date.now())
    } catch (error) {
      console.warn("[Drive] Resume was not confirmed.", error)
      if (mountedRef.current && driveActionTokenRef.current === actionToken) {
        setLocationError(getDriveCommandErrorMessage(error, "resume"))
      }
    } finally {
      if (mountedRef.current && driveActionTokenRef.current === actionToken) {
        setIsStartingDrive(false)
      }
    }
  }

  const pauseCurrentDrive = async () => {
    if (isStartingDrive) return
    const actionToken = ++driveActionTokenRef.current
    setIsStartingDrive(true)
    setShowStopConfirm(false)
    setLocationError(null)

    try {
      if (Capacitor.isNativePlatform()) {
        if (!driveId) throw new Error("No native drive is bound.")
        await runNativeDriveCommand(() => Drive.pauseDrive({
          driveId,
          userId: requireNativeDriveUserId(),
        }))
      } else {
        const now = Date.now()
        tick(undefined, now)
        pauseDrive(now)
      }
    } catch (error) {
      console.warn("[Drive] Pause was not confirmed.", error)
      if (mountedRef.current && driveActionTokenRef.current === actionToken) {
        setLocationError(getDriveCommandErrorMessage(error, "pause"))
      }
    } finally {
      if (mountedRef.current && driveActionTokenRef.current === actionToken) {
        setIsStartingDrive(false)
      }
    }
  }

  const handlePrimaryAction = () => {
    if (isSaving || isPreparingStop || isStartingDrive) return

    if (isRunning) {
      void pauseCurrentDrive()
      return
    }

    if (hasActiveDrive) {
      void resumeCurrentDrive()
      return
    }

    void startNewDrive()
  }

  const handleStopRequest = async () => {
    if (saveDisabled || isPreparingStop || isStartingDrive) return
    driveActionTokenRef.current += 1
    setIsStartingDrive(false)
    setIsMaximized(false)
    wasRunningBeforeStopRef.current = session.isRunning
    setShowStopConfirm(true)
    setIsPreparingStop(true)

    try {
      const activeSession = useActiveDriveStore.getState().session
      if (activeSession.isRunning) {
        if (Capacitor.isNativePlatform() && driveId) {
          try {
            await runNativeDriveCommand(() => Drive.pauseDrive({
              driveId,
              userId: requireNativeDriveUserId(),
            }))
          } catch (error) {
            console.warn("[Drive] Pause before Stop was not confirmed.", error)
            if (mountedRef.current) {
              setLocationError(getDriveCommandErrorMessage(error, "pause"))
            }
          }
        } else if (!Capacitor.isNativePlatform()) {
          const now = Date.now()
          tick(undefined, now)
          pauseDrive(now)
        }
      }
      await createFrozenSnapshot()
    } finally {
      if (mountedRef.current) setIsPreparingStop(false)
    }
  }

  const handleCancelStop = () => {
    snapshotAbortRef.current?.abort()
    snapshotAbortRef.current = null
    frozenSnapshotRef.current = null

    setShowStopConfirm(false)
    setIsPreparingStop(false)

    if (wasRunningBeforeStopRef.current) {
      void resumeCurrentDrive()
    }

    wasRunningBeforeStopRef.current = false
  }

  const handleSaveDrive = async () => {
    if (isSaving || isPreparingStop || isStartingDrive) return

    driveActionTokenRef.current += 1
    setIsStartingDrive(false)
    setIsSaving(true)
    const saveUserId = auth.currentUser?.uid ?? null
    let nativeStopCompleted = false

    try {
      clearRuntimeLoops()

      const isNative = Capacitor.isNativePlatform()
      let driveToSave: DriveEntry | null = null

      if (isNative) {
        if (!saveUserId || !driveId) throw new Error("An authenticated native drive is required.")
        const context = getNativeHistoryContext(saveUserId)
        const freshSession = useActiveDriveStore.getState().session
        const nativeResult = await runNativeDriveCommand(() => Drive.stopDrive({
          driveId, userId: saveUserId,
        }))
        nativeStopCompleted = true
        let nativeRouteCoords: RouteCoord[] = []
        let routeComplete = nativeResult.pointCount === 0
        if (!routeComplete) {
          try {
            const nativeRoute = await Drive.getDriveRoute({
              driveId: nativeResult.driveId, userId: saveUserId, maxPoints: 1_000,
            })
            nativeRouteCoords = nativeRoute.routeCoords.map(point => ({ ...point }))
            routeComplete = true
          } catch (error) {
            console.warn("[Drive] Native route preview will be retried during history import.", error)
          }
        }
        // Persist independently of the component lifetime. Account/deletion
        // guards live in the store; the importer retries an interrupted save.
        driveToSave = await saveNativeDriveToHistory(mapFinalizedDriveToEntry(nativeResult, {
          weather: freshSession.weather,
          startCoord: nativeRouteCoords[0] ?? null,
          routeCoords: nativeRouteCoords,
          liveMiles: freshSession.liveMiles,
        }), context, routeComplete)
        if (!driveToSave) return // An intentional history deletion wins.
      } else {
        driveToSave = frozenSnapshotRef.current
          ? await frozenSnapshotRef.current : await createFrozenSnapshot()
        if (!driveToSave) {
          if (mountedRef.current) setLocationError(
            "This drive could not be saved because it has no recorded active time."
          )
          return
        }
        if (!mountedRef.current || (auth.currentUser?.uid ?? null) !== saveUserId) return
        saveDrive(driveToSave)
      }

      if (!mountedRef.current || (auth.currentUser?.uid ?? null) !== saveUserId) return
      const currentDriveId = useActiveDriveStore.getState().session.driveId
      if (currentDriveId && currentDriveId !== driveToSave.id) return
      setCurrentDrive(driveToSave)
      hardReset()
      setShowStopConfirm(false)
      setScreen("todaysDrive")
    } catch (error) {
      console.error("[ActiveDrive] Save failed:", error)
      if (mountedRef.current && (auth.currentUser?.uid ?? null) === saveUserId) {
        setLocationError(nativeStopCompleted
          ? "Your drive is finalized on this device, but history could not be updated. History import will retry; do not create a replacement drive."
          : getDriveCommandErrorMessage(error, "stop"))
      }
    } finally {
      if (mountedRef.current) {
        setIsSaving(false)
        setIsPreparingStop(false)
      }

      frozenSnapshotRef.current = null
      snapshotAbortRef.current = null
      wasRunningBeforeStopRef.current = false
    }
  }

  const solarVerificationText =
    Capacitor.isNativePlatform()
      ? "Day/night estimates; native classification is confirmed when saved."
      : session.solarStatus === "verified"
      ? "Lighting calculated from local sunrise and sunset"
      : "Solar verification pending"

    return isMaximized ? (
    <DriveDashboard
      currentSpeed={currentSpeed}
      gpsHeading={session.lastCoord?.heading ?? null}
      liveMiles={displayedMiles}
      outsideTempF={session.outsideTempF}
      formattedTimer={formattedElapsed}
      isNightMode={isNight}
      onMinimize={onMinimize}
      isRunning={isRunning}
      hasActiveDrive={hasActiveDrive}
      onStart={() => void startNewDrive()}
      onPause={() => void pauseCurrentDrive()}
      onResume={() => void resumeCurrentDrive()}
      onEnd={handleStopRequest}
    />
  ) : (
    <div
      className="flex w-full justify-center px-3 pt-3 text-white sm:px-4"
      style={{
        paddingBottom: "max(2rem, calc(env(safe-area-inset-bottom, 0px) + 1.5rem))",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right, 0px))",
      }}
    >
      <div className="w-full max-w-[46rem]">
        <section className="mx-auto w-full max-w-[42rem] overflow-hidden rounded-[28px] border border-white/15 bg-white/10 shadow-[0_14px_40px_rgba(0,0,0,0.22)] backdrop-blur-sm">
          <div className="h-1 w-full bg-gradient-to-r from-[#f9c80e] via-white/70 to-[#0A1E5E]" />

          <div className="p-4 sm:p-5">
            <div className="rounded-[24px] border border-white/10 bg-[#08194A]/80 px-4 py-5 shadow-inner sm:px-5">
              <div className="flex flex-col items-start gap-2">
                <p className="text-[clamp(1.5rem,4vw,2.3rem)] font-extrabold leading-none tracking-tight break-words">
                  Live Tracking
                </p>

                <div className="flex items-center gap-2">
                  {isRunning ? (
                    <span className="relative flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#35ff69] opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-[#35ff69]" />
                    </span>
                  ) : hasActiveDrive ? (
                    <span className="relative flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
                    </span>
                  ) : null}

                  <p className="text-sm font-medium text-white/80 sm:text-base">
                    {isRunning
                      ? "Drive in progress"
                      : hasActiveDrive
                        ? "Drive paused"
                        : "Ready to start"}
                  </p>
                </div>

                <div
                  className={`mt-1 inline-block rounded-full px-3 py-1 text-[10px] font-bold tracking-[0.16em] ${
                    isSolarUnverified
                      ? "bg-amber-300 text-[#08194A]"
                      : isNight
                        ? "bg-[#112869] text-white ring-1 ring-[#f9c80e]/40"
                        : "bg-white text-[#08194A]"
                  }`}
                >
                  {isSolarUnverified ? "VERIFYING" : isNight ? "NIGHT" : "DAY"}
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-white/10 bg-[#06153E]/95 px-3 py-3 text-center">
                <div className="flex items-center justify-center gap-2">
                  {isSolarUnverified ? (
                    <QuestionMarkCircleIcon className="h-5 w-5 shrink-0 text-[#f9c80e]" />
                  ) : isNight ? (
                    <MoonIcon className="h-5 w-5 shrink-0 text-[#f9c80e]" />
                  ) : (
                    <SunIcon className="h-5 w-5 shrink-0 text-[#f9c80e]" />
                  )}

                  <p className="text-sm font-bold">{lightingLabel}</p>
                </div>

                <p className="mt-1 text-xs text-white/70">
                  {solarVerificationText}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-6 flex max-w-[42rem] flex-col items-center space-y-3">
          <p
            className={`text-sm uppercase tracking-[0.18em] ${
              isRunning ? "text-[#35ff69]" : "text-red-300"
            }`}
          >
            {isRunning
              ? "Drive Active"
              : hasActiveDrive
                ? "Drive Paused"
                : "Ready to Start"}
          </p>

          {session.exceededMaxDuration && (
            <div className="mt-2 rounded-lg border border-red-300/40 bg-red-100/10 px-3 py-2 text-center">
              <p className="text-[10px] font-semibold text-red-200">
                Drive exceeded maximum duration - please stop and save.
              </p>
            </div>
          )}

          <div className="flex w-full items-center justify-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={
                isSaving ||
                isPreparingStop ||
                isStartingDrive ||
                cappedAndUnresumable
              }
              aria-label={
                isRunning
                  ? "Pause drive timer"
                  : hasActiveDrive
                    ? "Resume drive timer"
                    : "Start drive timer"
              }
              className={`flex h-16 w-16 shrink-0 touch-manipulation select-none items-center justify-center rounded-full border-4 border-white shadow-xl transition active:scale-90 disabled:cursor-not-allowed disabled:bg-gray-500 ${
                isRunning
                  ? "bg-[#00A651] active:bg-[#008a43]"
                  : "bg-red-600 active:bg-red-700"
              }`}
            >
              {isRunning ? (
                <span className="h-4 w-4 rounded-sm bg-white" />
              ) : (
                <span className="ml-1 h-0 w-0 border-b-[8px] border-l-[13px] border-t-[8px] border-b-transparent border-l-white border-t-transparent" />
              )}
            </button>

            <div className="flex min-w-0 items-center">
              <p className="text-[clamp(1.9rem,8vw,3.5rem)] sm:text-[4rem] font-black leading-none tracking-tight tabular-nums">
                {formattedElapsed}
              </p>
            </div>
          </div>

          {hasActiveDrive && (
            <button
              type="button"
              onClick={onMaximize}
              className="mt-1 flex items-center gap-2 rounded-full border border-[#f9c80e]/40 bg-[#f9c80e]/10 px-3 py-1.5 transition active:scale-95"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f9c80e] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#f9c80e]" />
              </span>
              <span className="text-[11px] font-semibold tracking-wide text-[#f9c80e]">
                View full dashboard
              </span>
              <span className="text-[11px] text-[#f9c80e]">{"\u2192"}</span>
            </button>
          )}
        </section>

        <section className="mx-auto mt-5 w-full max-w-[42rem] overflow-hidden rounded-[28px] border-2 border-[#0A1E5E]/50 bg-white text-[#08194A] shadow-[0_18px_40px_rgba(0,0,0,0.18)]">
          <div className="h-1 w-full bg-gradient-to-r from-[#f9c80e] via-[#ffe27a] to-[#0A1E5E]" />

          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#0A1E5E]/50">
                  Active Drive
                </p>
                <h2 className="mt-0.5 text-lg font-extrabold">Drive Summary</h2>
              </div>

              <span className="shrink-0 whitespace-nowrap rounded-full bg-[#F4F6FA] px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-[#08194A] ring-1 ring-[#0A1E5E]/10">
                {lightingLabel}
              </span>
            </div>

            <div className="mt-4 flex flex-col gap-2">
  <div className="flex items-center justify-between rounded-xl border border-[#0A1E5E]/12 bg-[#F7F9FC] px-4 py-2.5 shadow-sm">
    <p className="pr-3 text-[10px] uppercase tracking-[0.16em] text-[#0A1E5E]/50">
      Active Duration
    </p>
    <p className="whitespace-nowrap text-xl font-black tabular-nums leading-tight">
      {formattedElapsed}
    </p>
  </div>

  <p className="px-1 text-[10px] leading-relaxed text-[#0A1E5E]/65">
    Excludes setup time and pauses.
  </p>

              <div className="flex items-center justify-between rounded-xl border border-[#0A1E5E]/12 bg-[#F7F9FC] px-4 py-2.5 shadow-sm">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#0A1E5E]/50">
                  Distance
                </p>
                <p className="whitespace-nowrap text-xl font-black tabular-nums leading-tight">
                  {displayedMiles === null ? "\u2014" : safeNumber(displayedMiles).toFixed(1)}
                  <span className="ml-1 text-xs font-bold text-[#0A1E5E]/55">
                    mi
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl border border-[#0A1E5E]/12 bg-[#F4F6FA] p-3 text-center">
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-[#0A1E5E]/50">
                  Day
                </p>
                <p className="mt-1 text-sm font-bold">
                  {formatLightingHours(Capacitor.isNativePlatform() ? nativeStats?.dayDurationMs : session.dayMs)}
                </p>
              </div>

              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-[#0A1E5E]/50">
                  Darkness
                </p>
                <p className="mt-1 text-sm font-bold">
                  {formatLightingHours(Capacitor.isNativePlatform() ? nativeStats?.nightDurationMs : session.nightMs)}
                </p>
              </div>

              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-[#0A1E5E]/50">
                  Unverified
                </p>
                <p className="mt-1 text-sm font-bold">
                  {formatLightingHours(Capacitor.isNativePlatform() ? nativeStats?.unverifiedDurationMs : session.unverifiedMs)}
                </p>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-[#0A1E5E]/12 bg-[#F4F6FA] p-3 text-center">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#0A1E5E]/50">
                  Start Time
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {session.startTime
                    ? new Date(session.startTime).toLocaleTimeString()
                    : "--"}
                </p>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#0A1E5E]/50">
                  Weather
                </p>
                <p className="mt-1 truncate text-sm font-semibold">
                  {session.weather ?? "Not selected"}
                </p>
              </div>
            </div>

            <div className="mt-3">
              <p className="mb-2 text-center text-[10px] uppercase tracking-[0.16em] text-[#0A1E5E]/50">
                Weather Conditions
              </p>

              <div className="grid grid-cols-4 gap-1.5">
                {["Clear", "Rain", "Snow", "Fog"].map((weather) => {
                  const selected = session.weather === weather

                  return (
                    <button
                      key={weather}
                      type="button"
                      onClick={() => setWeather(selected ? null : weather)}
                      className={`min-h-[44px] touch-manipulation select-none rounded-full border px-1 py-2 text-xs font-semibold transition active:scale-95 ${
                        selected
                          ? "border-transparent bg-[#f9c80e] text-[#08194A] shadow-[0_0_10px_rgba(249,200,14,0.25)]"
                          : "border-[#0A1E5E]/12 bg-white text-[#0A1E5E]/65 active:bg-[#f9c80e]/10"
                      }`}
                    >
                      {weather}
                    </button>
                  )
                })}
              </div>
            </div>

            {displayedError && (
              <div className="mt-3 rounded-xl border-2 border-red-300 bg-red-50 px-3 py-2.5 text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-red-600">
                  Drive needs attention
                </p>
                <p className="mt-0.5 text-xs font-medium text-red-700">
                  {displayedError}
                </p>
                {notificationSettingsNeeded && Capacitor.isNativePlatform() && (
                  <button
                    type="button"
                    onClick={() => void openNotificationSettings()}
                    disabled={openingNotificationSettings}
                    className="mt-2 min-h-[44px] text-xs font-semibold text-red-700 underline disabled:opacity-50"
                  >
                    {openingNotificationSettings ? "Opening settings..." : "Open notification settings"}
                  </button>
                )}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={
                  isSaving ||
                  isPreparingStop ||
                  isStartingDrive ||
                  cappedAndUnresumable
                }
                className={`min-h-[48px] touch-manipulation select-none rounded-xl py-3.5 text-sm font-bold text-white shadow-md transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 ${
                  isRunning
                    ? "bg-red-600 active:bg-red-700"
                    : hasActiveDrive
                      ? "bg-green-600 active:bg-green-700"
                      : "bg-[#08194A] active:bg-[#0A1E5E]"
                }`}
              >
                {isStartingDrive
                  ? "Starting..."
                  : isRunning
                    ? "Pause Timer"
                    : hasActiveDrive
                      ? "Resume Timer"
                      : "Start Timer"}
              </button>

              <button
                type="button"
                onClick={handleStopRequest}
                disabled={saveDisabled || isStartingDrive}
                className="min-h-[48px] touch-manipulation select-none rounded-xl bg-[#08194A] py-3.5 text-sm font-bold text-white shadow-md transition active:scale-[0.98] active:bg-[#0A1E5E] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
              >
                {isPreparingStop ? "Preparing..." : "Stop Drive"}
              </button>
            </div>

            {showStopConfirm && (
              <div
                ref={stopConfirmRef}
                className="mt-3 rounded-xl border-2 border-[#f9c80e]/45 bg-[#FFF9E8] p-4 shadow-sm"
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0A1E5E]/55">
                  Confirm Stop
                </p>
                <h3 className="mt-1 text-base font-extrabold">
                  End and save this drive?
                </h3>
                <p className="mt-1 text-xs text-[#0A1E5E]/70">
                  Active time is split using local sunrise and sunset. Paused
                  time is excluded.
                </p>

                {isPreparingStop && (
                  <p className="mt-2 text-xs font-semibold text-[#0A1E5E]">
                    Preparing final snapshot...
                  </p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCancelStop}
                    disabled={isSaving}
                    className="min-h-[48px] touch-manipulation select-none rounded-xl border border-[#0A1E5E]/15 bg-white py-3 text-sm font-bold text-[#08194A] transition active:scale-[0.98] active:bg-[#F7F9FC] disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveDrive}
                    disabled={isSaving || isPreparingStop || isStartingDrive}
                    className="min-h-[48px] touch-manipulation select-none rounded-xl bg-[#08194A] py-3 text-sm font-bold text-white shadow-md transition active:scale-[0.98] active:bg-[#0A1E5E] disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
                  >
                    {isSaving ? "Saving..." : "Save and End"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {showDisclosure &&
          createPortal(
            <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-8">
              <div className="flex min-h-full items-start justify-center">
                <BackgroundLocationDisclosure

                  onContinue={continueLocationDisclosure}

                  onCancel={() => {
                    setShowDisclosure(false)
                    setLocationError(
                      "Location access is needed to start and verify a drive."
                    )
                  }}
                />
              </div>
            </div>,
            document.body
          )}
      </div>
    </div>
  )
}

export default ActiveDriveContent
