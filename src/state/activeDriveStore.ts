// src/state/activeDriveStore.ts


import { App as CapacitorApp } from "@capacitor/app"
import { Capacitor } from "@capacitor/core"
import { auth } from "../firebase"
import type { NativeDriveLiveStats } from "../native/drive"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import {
  computeDayNightSplit,
  getCurrentSolarMode,
  getSolarWindowForDate,
  MAX_DRIVE_DURATION_MS,
} from "../engine/solarEngine"


export type DriveMode = "day" | "night" | "unverified"


export type RouteCoord = {
  lat: number
  lng: number
  timestampMs?: number
  breakBefore?: boolean
  at?: number
  accuracy?: number | null
  heading?: number | null
  gpsSpeedMps?: number | null
}


export type ActiveDriveSession = {
  isActive: boolean
  isRunning: boolean
  exceededMaxDuration: boolean

  driveId: string | null

  startTime: number | null
  stopTime: number | null


  dayMs: number
  nightMs: number
  unverifiedMs: number
  pausedMs: number


  currentMode: DriveMode
  solarStatus: "verified" | "unverified"


  lastUpdated: number | null
  lastTickAt: number | null


  weather: string | null
  outsideTempF: number | null
  outsideTempUpdatedAt: number | null


  location: { latitude: number; longitude: number } | null


  liveMiles: number
  currentSpeed: number
  // Timestamp of the last tick where a speed value was actually derived
  // (from native GPS speed or the manual haversine/time-delta fallback) â€”
  // not merely the last time a coordinate arrived. Used to detect when
  // coordinates keep arriving but none of them yield a usable speed, so
  // currentSpeed can be reset instead of staying stuck at a stale value.
  lastValidSpeedAt: number | null
  startCoord: RouteCoord | null
  lastCoord: RouteCoord | null
  routeTrail: RouteCoord[]
}


type StartDriveOptions = {
  weather?: string | null
}


type ActiveDriveStore = {
  session: ActiveDriveSession

  // Read-time native evidence is process-local and never persisted.
  nativeStats: NativeDriveLiveStats | null
  nativeReceivedAtPerformanceMs: number | null
  nativeReadError: string | null
  nativeCommandCount: number
  applyNativeStats: (stats: NativeDriveLiveStats, userId: string) => void
  setNativeReadError: (message: string | null) => void
  beginNativeCommand: () => void
  endNativeCommand: () => void
  getActiveDurationMs: () => number | null


  hardReset: () => void


  startDrive: (
    now?: number,
    coord?: RouteCoord | null,
    options?: StartDriveOptions & { driveId?: string }
  ) => void


  pauseDrive: (now?: number) => void
  resumeDrive: (now?: number) => void


  stopDrive: (
    now?: number,
    finalCoord?: RouteCoord | null
  ) => void


  tick: (coord?: RouteCoord | null, nowOverride?: number) => void


  setWeather: (weather: string | null) => void
  setOutsideTemp: (temperatureF: number | null, updatedAt?: number) => void
  appendRoutePoint: (coord: RouteCoord) => void
  clearRoute: () => void


  getElapsedSeconds: () => number


  getDayNightSeconds: () => {
    daySeconds: number
    nightSeconds: number
    unverifiedSeconds: number
  }


  getCurrentMode: () => DriveMode


  _tickInterval: number | null
  _appStateListener: (() => void) | null
  _tickGeneration: number


  startGlobalTick: () => void
  stopGlobalTick: () => void
}


const STORAGE_KEY = "njdrive50_active_drive"
const MAX_ROUTE_POINTS = 500
const EARTH_RADIUS_MILES = 3958.7613
const GLOBAL_TICK_MS = 1_000
const NATIVE_EXTRAPOLATION_LIMIT_MS = 10 * 60 * 1_000

function monotonicNow(): number {
  return typeof performance !== "undefined" ? performance.now() : 0
}
const MIN_MOVEMENT_MILES = 0.01
const MAX_SINGLE_POINT_JUMP_MILES = 2


const MAX_GPS_ACCURACY_METERS = 65
const MIN_SPEED_SAMPLE_MS = 1_000
const MAX_SPEED_SAMPLE_MS = 15_000
const MAX_REASONABLE_SPEED_MPH = 120
// No coordinate at all arrived for this long (poll failed/was skipped
// entirely) â€” zero out speed. See tick()'s "else" branch.
const SPEED_STALE_AFTER_MS = 15_000
// Coordinates ARE arriving, but neither native GPS speed nor the manual
// distance/time fallback could produce a value from them (e.g. the device
// omitted position.coords.speed for that fix). Shorter than
// SPEED_STALE_AFTER_MS because this represents an ongoing data-quality
// problem across active fixes, not just a single missed poll.
const SPEED_UNAVAILABLE_STALE_MS = 5_000
// Suppress only near-zero GPS drift while parked.
// A 4 mph cutoff visibly delays movement at launch and hides real low-speed
// deceleration. Keep genuine 1â€“3 mph movement visible.
const PARKED_SPEED_THRESHOLD_MPH = 1.2
const TINY_MOVEMENT_MILES = 0.001



const METERS_PER_SECOND_TO_MPH = 2.236936


export const UNVERIFIED_GRACE_MS = 45_000


function isBrowser(): boolean {
  return typeof window !== "undefined"
}


const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
}


function createInitialSession(): ActiveDriveSession {
  return {
    isActive: false,
    isRunning: false,
    exceededMaxDuration: false,

    driveId: null,

    startTime: null,
    stopTime: null,


    dayMs: 0,
    nightMs: 0,
    unverifiedMs: 0,
    pausedMs: 0,


    currentMode: "unverified",
    solarStatus: "unverified",


    lastUpdated: null,
    lastTickAt: null,


    weather: null,
    outsideTempF: null,
    outsideTempUpdatedAt: null,


    location: null,


    liveMiles: 0,
    currentSpeed: 0,
    lastValidSpeedAt: null,
    startCoord: null,
    lastCoord: null,
    routeTrail: [],
  }
}


function normalizeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}


function normalizeNonNegativeNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, value)
    : fallback
}


function normalizeHeading(value: number): number {
  return ((value % 360) + 360) % 360
}


function isValidCoord(
  coord: RouteCoord | null | undefined
): coord is RouteCoord {
  return Boolean(
    coord &&
      Number.isFinite(coord.lat) &&
      Number.isFinite(coord.lng) &&
      coord.lat >= -90 &&
      coord.lat <= 90 &&
      coord.lng >= -180 &&
      coord.lng <= 180
  )
}


function normalizeRouteCoord(value: unknown): RouteCoord | null {
  if (!value || typeof value !== "object") return null


  const raw = value as Partial<RouteCoord>


  if (
    typeof raw.lat !== "number" ||
    !Number.isFinite(raw.lat) ||
    raw.lat < -90 ||
    raw.lat > 90 ||
    typeof raw.lng !== "number" ||
    !Number.isFinite(raw.lng) ||
    raw.lng < -180 ||
    raw.lng > 180
  ) {
    return null
  }


  return {
    lat: raw.lat,
    lng: raw.lng,
    at:
      typeof raw.at === "number" && Number.isFinite(raw.at)
        ? raw.at
        : undefined,
    accuracy:
      typeof raw.accuracy === "number" && Number.isFinite(raw.accuracy)
        ? Math.max(0, raw.accuracy)
        : null,
    heading:
      typeof raw.heading === "number" && Number.isFinite(raw.heading)
        ? normalizeHeading(raw.heading)
        : null,
    gpsSpeedMps:
      typeof raw.gpsSpeedMps === "number" && Number.isFinite(raw.gpsSpeedMps)
        ? Math.max(0, raw.gpsSpeedMps)
        : null,
  }
}


function normalizeRouteTrail(value: unknown): RouteCoord[] {
  if (!Array.isArray(value)) return []


  return value
    .map(normalizeRouteCoord)
    .filter((coord): coord is RouteCoord => coord !== null)
    .slice(-MAX_ROUTE_POINTS)
}


function normalizeSession(value: unknown): ActiveDriveSession {
  const initial = createInitialSession()


  if (!value || typeof value !== "object") return initial


  const raw = value as Partial<ActiveDriveSession>


  const currentMode: DriveMode =
    raw.currentMode === "day" || raw.currentMode === "night"
      ? raw.currentMode
      : "unverified"


  return {
    isActive: raw.isActive === true,
    isRunning: raw.isRunning === true,
    exceededMaxDuration: raw.exceededMaxDuration === true,

    driveId: typeof raw.driveId === "string" ? raw.driveId : null,


    startTime: normalizeNumber(raw.startTime),
    stopTime: normalizeNumber(raw.stopTime),


    dayMs: normalizeNonNegativeNumber(raw.dayMs),
    nightMs: normalizeNonNegativeNumber(raw.nightMs),
    unverifiedMs: normalizeNonNegativeNumber(raw.unverifiedMs),
    pausedMs: normalizeNonNegativeNumber(raw.pausedMs),


    currentMode,
    solarStatus: raw.solarStatus === "verified" ? "verified" : "unverified",


    lastUpdated: normalizeNumber(raw.lastUpdated),
    lastTickAt: normalizeNumber(raw.lastTickAt),


    weather: typeof raw.weather === "string" ? raw.weather : null,
    outsideTempF:
      typeof raw.outsideTempF === "number" &&
      Number.isFinite(raw.outsideTempF)
        ? raw.outsideTempF
        : null,
    outsideTempUpdatedAt: normalizeNumber(raw.outsideTempUpdatedAt),


    location:
      raw.location &&
      typeof (raw.location as { latitude?: unknown }).latitude === "number" &&
      typeof (raw.location as { longitude?: unknown }).longitude === "number"
        ? {
            latitude: (raw.location as { latitude: number }).latitude,
            longitude: (raw.location as { longitude: number }).longitude,
          }
        : null,


    liveMiles: normalizeNonNegativeNumber(raw.liveMiles),
    currentSpeed: normalizeNonNegativeNumber(raw.currentSpeed),
    lastValidSpeedAt: normalizeNumber(raw.lastValidSpeedAt),


    startCoord: normalizeRouteCoord(raw.startCoord),
    lastCoord: normalizeRouteCoord(raw.lastCoord),
    // routeTrail is intentionally NOT restored from persisted storage â€”
    // see partialize() below for why it's excluded from disk entirely.
    routeTrail: normalizeRouteTrail(raw.routeTrail),
  }
}


function normalizeIncomingCoord(coord: RouteCoord, now: number): RouteCoord {
  return {
    lat: coord.lat,
    lng: coord.lng,
    at:
      typeof coord.at === "number" && Number.isFinite(coord.at)
        ? coord.at
        : now,
    accuracy:
      typeof coord.accuracy === "number" && Number.isFinite(coord.accuracy)
        ? Math.max(0, coord.accuracy)
        : null,
    heading:
      typeof coord.heading === "number" && Number.isFinite(coord.heading)
        ? normalizeHeading(coord.heading)
        : null,
    gpsSpeedMps:
      typeof coord.gpsSpeedMps === "number" &&
      Number.isFinite(coord.gpsSpeedMps)
        ? Math.max(0, coord.gpsSpeedMps)
        : null,
  }
}


function getSolarStatus(
  dayMs: number,
  nightMs: number,
  unverifiedMs: number
): "verified" | "unverified" {
  const hasSolarClassification = dayMs + nightMs > 0


  return hasSolarClassification && unverifiedMs <= UNVERIFIED_GRACE_MS
    ? "verified"
    : "unverified"
}


function flushSessionToNow(
  session: ActiveDriveSession,
  now: number,
  coord?: RouteCoord | null
): ActiveDriveSession {
  if (!session.isActive || !session.isRunning || session.startTime === null) {
    return session
  }


  // Android owns accumulated lighting time, including pauses and background
  // intervals. JS still updates the live solar label from available location.
  if (Capacitor.isNativePlatform()) {
    const effectiveCoord = coord ?? session.lastCoord ?? session.startCoord
    const validCoord = isValidCoord(effectiveCoord) ? effectiveCoord : null
    return {
      ...session,
      currentMode: validCoord
        ? getCurrentSolarMode(new Date(now), validCoord.lat, validCoord.lng)
        : "unverified",
      solarStatus: getSolarStatus(session.dayMs, session.nightMs, session.unverifiedMs),
      lastUpdated: now,
      lastTickAt: now,
    }
  }

  const totalElapsedMs = now - session.startTime - session.pausedMs


  if (!Capacitor.isNativePlatform() && totalElapsedMs > MAX_DRIVE_DURATION_MS) {
    return {
      ...session,
      isRunning: false,
      exceededMaxDuration: true,
      solarStatus: "unverified",
      stopTime: now,
      lastUpdated: now,
      lastTickAt: now,
      currentSpeed: 0,
    }
  }


  const baseline = session.lastTickAt ?? session.startTime


  if (!Number.isFinite(baseline) || now <= baseline) {
    return { ...session, lastUpdated: now }
  }


  const gapMs = now - baseline
  const smallGapMs = 60_000
  const effectiveCoord = coord ?? session.lastCoord ?? session.startCoord
  const validCoord = isValidCoord(effectiveCoord) ? effectiveCoord : null


  let addDay = 0
  let addNight = 0
  let addUnverified = 0


  if (gapMs <= smallGapMs || !validCoord) {
    const mode = validCoord
      ? getCurrentSolarMode(new Date(baseline), validCoord.lat, validCoord.lng)
      : "unverified"


    if (mode === "day") addDay = gapMs
    else if (mode === "night") addNight = gapMs
    else addUnverified = gapMs
  } else {
    const split = computeDayNightSplit(
      new Date(baseline),
      new Date(now),
      (date: Date) =>
        getSolarWindowForDate(validCoord!.lat, validCoord!.lng, date)
    )


    if (split.mode === "solar") {
      addDay = split.dayHours * 3_600_000
      addNight = split.nightHours * 3_600_000
    } else {
      addUnverified = gapMs
    }
  }


  const dayMs = session.dayMs + addDay
  const nightMs = session.nightMs + addNight
  const unverifiedMs = session.unverifiedMs + addUnverified


  return {
    ...session,
    dayMs,
    nightMs,
    unverifiedMs,
    currentMode: validCoord
      ? getCurrentSolarMode(new Date(now), validCoord.lat, validCoord.lng)
      : "unverified",
    solarStatus: getSolarStatus(dayMs, nightMs, unverifiedMs),
    lastUpdated: now,
    lastTickAt: now,
  }
}


function haversineMiles(a: RouteCoord, b: RouteCoord): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180


  const dLat = radians(b.lat - a.lat)
  const dLng = radians(b.lng - a.lng)
  const lat1 = radians(a.lat)
  const lat2 = radians(b.lat)


  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)


  const h =
    sinLat * sinLat +
    Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng


  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h))
}


function shouldCountDistance(deltaMiles: number): boolean {
  return (
    Number.isFinite(deltaMiles) &&
    deltaMiles >= MIN_MOVEMENT_MILES &&
    deltaMiles <= MAX_SINGLE_POINT_JUMP_MILES
  )
}


function isUsableSpeedCoord(coord: RouteCoord): boolean {
  return (
    coord.accuracy === null ||
    coord.accuracy === undefined ||
    coord.accuracy <= MAX_GPS_ACCURACY_METERS
  )
}


function calculateManualSpeedMph(
  from: RouteCoord,
  to: RouteCoord
): number | null {
  if (!isUsableSpeedCoord(from) || !isUsableSpeedCoord(to)) return null


  if (
    typeof from.at !== "number" ||
    typeof to.at !== "number" ||
    to.at <= from.at
  ) {
    return null
  }


  const elapsedMs = to.at - from.at


  if (elapsedMs < MIN_SPEED_SAMPLE_MS || elapsedMs > MAX_SPEED_SAMPLE_MS) {
    return null
  }


  const deltaMiles = haversineMiles(from, to)
  const speedMph = deltaMiles / (elapsedMs / 3_600_000)


  if (
    !Number.isFinite(speedMph) ||
    speedMph < 0 ||
    speedMph > MAX_REASONABLE_SPEED_MPH
  ) {
    return null
  }


  return speedMph
}


function calculateGpsSpeedMph(coord: RouteCoord): number | null {
  if (
    typeof coord.gpsSpeedMps !== "number" ||
    !Number.isFinite(coord.gpsSpeedMps)
  ) {
    return null
  }


  const speedMph =
    Math.max(0, coord.gpsSpeedMps) * METERS_PER_SECOND_TO_MPH


  if (
    !Number.isFinite(speedMph) ||
    speedMph > MAX_REASONABLE_SPEED_MPH
  ) {
    return null
  }


  return speedMph
}



export const useActiveDriveStore = create<ActiveDriveStore>()(
  persist(
    (set, get) => ({
      session: createInitialSession(),
      nativeStats: null,
      nativeReceivedAtPerformanceMs: null,
      nativeReadError: null,
      nativeCommandCount: 0,

      beginNativeCommand: () => set((state) => ({
        nativeCommandCount: state.nativeCommandCount + 1,
      })),
      endNativeCommand: () => set((state) => ({
        nativeCommandCount: Math.max(0, state.nativeCommandCount - 1),
      })),
      setNativeReadError: (nativeReadError) => set({ nativeReadError }),

      applyNativeStats: (stats, userId) => {
        if (!Capacitor.isNativePlatform() || auth.currentUser?.uid !== userId) return
        const current = get()
        if (current.nativeCommandCount > 0) return
        if (
          current.nativeStats?.processEpoch === stats.processEpoch &&
          stats.sequence < current.nativeStats.sequence
        ) return

        const sameDrive = !!stats.driveId && current.session.driveId === stats.driveId
        const baseline = sameDrive ? current.session : createInitialSession()
        const running = stats.state === "ACTIVE"
        const managed = stats.state !== "NONE"
        const distance = stats.distanceMeters
        set({
          nativeStats: stats,
          nativeReceivedAtPerformanceMs: monotonicNow(),
          nativeReadError: null,
          session: {
            ...baseline,
            isActive: managed,
            isRunning: running,
            driveId: stats.driveId,
            startTime: stats.startedAtMs,
            dayMs: normalizeNonNegativeNumber(stats.dayDurationMs),
            nightMs: normalizeNonNegativeNumber(stats.nightDurationMs),
            unverifiedMs: normalizeNonNegativeNumber(stats.unverifiedDurationMs),
            liveMiles: typeof distance === "number" && Number.isFinite(distance)
              ? Math.max(0, distance) / 1609.344
              : baseline.liveMiles,
            currentSpeed: running ? baseline.currentSpeed : 0,
          },
        })
        if (running) get().startGlobalTick()
        else get().stopGlobalTick()
      },

      getActiveDurationMs: () => {
        const state = get()
        const native = state.nativeStats
        if (Capacitor.isNativePlatform() && native) {
          if (native.activeDurationMs === null) return null
          const base = Math.max(0, Math.min(MAX_DRIVE_DURATION_MS, native.activeDurationMs))
          if (
            !native.activeDurationRunning || native.state !== "ACTIVE" ||
            native.durationExtrapolationCapped ||
            state.nativeReceivedAtPerformanceMs === null
          ) return base
          const elapsed = Math.max(0, monotonicNow() - state.nativeReceivedAtPerformanceMs)
          const allowance = Math.max(
            0, NATIVE_EXTRAPOLATION_LIMIT_MS - (native.snapshotAgeMs ?? 0)
          )
          return Math.min(MAX_DRIVE_DURATION_MS, base + Math.min(elapsed, allowance))
        }
        const session = state.session
        const base = session.dayMs + session.nightMs + session.unverifiedMs
        return session.isActive && session.isRunning && session.lastTickAt !== null
          ? base + Math.max(0, Date.now() - session.lastTickAt)
          : base
      },


      hardReset: () => {
        get().stopGlobalTick()
        set({
          session: createInitialSession(),
          nativeStats: null,
          nativeReceivedAtPerformanceMs: null,
          nativeReadError: null,
        })
      },


      startDrive: (nowArg, coord, options) => {
        const now = nowArg ?? Date.now()


        const initialCoord =
          coord && isValidCoord(coord)
            ? normalizeIncomingCoord(coord, now)
            : null


        const currentMode = initialCoord
          ? getCurrentSolarMode(
              new Date(now),
              initialCoord.lat,
              initialCoord.lng
            )
          : "unverified"


        get().stopGlobalTick()


        set({
          session: {
            ...createInitialSession(),
            isActive: true,
            isRunning: true,
            driveId: options?.driveId ?? null,
            exceededMaxDuration: false,
            startTime: now,
            stopTime: null,
            lastTickAt: now,
            lastUpdated: now,
            currentMode,
            solarStatus:
              initialCoord && currentMode !== "unverified"
                ? "verified"
                : "unverified",
            weather: options?.weather ?? null,
            outsideTempF: null,
            outsideTempUpdatedAt: null,
            location: initialCoord
              ? {
                  latitude: initialCoord.lat,
                  longitude: initialCoord.lng,
                }
              : null,
            startCoord: initialCoord,
            lastCoord: initialCoord,
            routeTrail: initialCoord ? [initialCoord] : [],
          },
        })


        get().startGlobalTick()
      },


      pauseDrive: (nowArg) => {
        const now = nowArg ?? Date.now()


        set((state) => {
          const session = state.session


          if (!session.isActive || !session.isRunning) {
            return { session }
          }


          const flushed = flushSessionToNow(session, now)


          return {
            session: {
              ...flushed,
              isRunning: false,
              stopTime: now,
              currentSpeed: 0,
              lastUpdated: now,
            },
          }
        })


        get().stopGlobalTick()
      },


      resumeDrive: (nowArg) => {
        const now = nowArg ?? Date.now()


        set((state) => {
          const session = state.session


          if (!session.isActive || session.isRunning || session.startTime === null) {
            return { session }
          }


          const totalElapsedMs = now - session.startTime - session.pausedMs


          if (totalElapsedMs > MAX_DRIVE_DURATION_MS) {
            return {
              session: {
                ...session,
                exceededMaxDuration: true,
                currentSpeed: 0,
              },
            }
          }


          const coord = session.lastCoord ?? session.startCoord
          const pauseDurationMs =
            session.stopTime === null
              ? 0
              : Math.max(0, now - session.stopTime)


          return {
            session: {
              ...session,
              isRunning: true,
              stopTime: null,
              pausedMs: session.pausedMs + pauseDurationMs,
              currentSpeed: 0,
              currentMode: coord
                ? getCurrentSolarMode(new Date(now), coord.lat, coord.lng)
                : "unverified",
              solarStatus: getSolarStatus(
                session.dayMs,
                session.nightMs,
                session.unverifiedMs
              ),
              lastUpdated: now,
              lastTickAt: now,
            },
          }
        })


        get().startGlobalTick()
      },


      stopDrive: (nowArg, finalCoordArg) => {
        const now = nowArg ?? Date.now()


        set((state) => {
          const finalCoord =
            finalCoordArg && isValidCoord(finalCoordArg)
              ? normalizeIncomingCoord(finalCoordArg, now)
              : null


          const coordForSolar = finalCoord
            ? { ...finalCoord, at: now }
            : state.session.lastCoord
              ? { ...state.session.lastCoord, at: now }
              : state.session.startCoord
                ? { ...state.session.startCoord, at: now }
                : null


          const flushed = flushSessionToNow(state.session, now, coordForSolar)


          let liveMiles = flushed.liveMiles
          let routeTrail = flushed.routeTrail


          if (finalCoord) {
            const priorCoord = flushed.lastCoord


            if (priorCoord) {
              const deltaMiles = haversineMiles(priorCoord, finalCoord)


              if (!Capacitor.isNativePlatform() && shouldCountDistance(deltaMiles)) {
                liveMiles += deltaMiles
              }
            }


            const lastTrailPoint = routeTrail.at(-1)


            const isDuplicate =
              lastTrailPoint?.lat === finalCoord.lat &&
              lastTrailPoint?.lng === finalCoord.lng


            routeTrail = isDuplicate
              ? routeTrail
              : [...routeTrail, finalCoord].slice(-MAX_ROUTE_POINTS)
          }


          return {
            session: {
              ...flushed,
              isActive: false,
              isRunning: false,
              stopTime: now,
              lastUpdated: now,
              currentSpeed: 0,
              liveMiles,
              lastCoord: finalCoord
                ? { ...finalCoord, at: now }
                : flushed.lastCoord
                  ? { ...flushed.lastCoord, at: now }
                  : null,
              routeTrail,
              location: finalCoord
                ? {
                    latitude: finalCoord.lat,
                    longitude: finalCoord.lng,
                  }
                : flushed.location,
            },
          }
        })


        get().stopGlobalTick()
      },


      tick: (coord, nowOverride) => {
        const now = nowOverride ?? Date.now()


        set((state) => {
          const session = state.session


          if (
            !session.isActive ||
            !session.isRunning ||
            session.startTime === null
          ) {
            return { session }
          }


          const incomingCoord =
            coord && isValidCoord(coord)
              ? normalizeIncomingCoord(coord, now)
              : null


          const next = flushSessionToNow(session, now, incomingCoord)


          let liveMiles = next.liveMiles
          let currentSpeed = next.currentSpeed
          let lastValidSpeedAt = next.lastValidSpeedAt
          let lastCoord = next.lastCoord
          let routeTrail = next.routeTrail
          let startCoord = next.startCoord
          let location = next.location


          if (incomingCoord) {
  if (lastCoord) {
    const deltaMiles = haversineMiles(lastCoord, incomingCoord)


    if (!Capacitor.isNativePlatform() && shouldCountDistance(deltaMiles)) {
      liveMiles += deltaMiles
    }


    const gpsSpeedMph = calculateGpsSpeedMph(incomingCoord)
    const manualSpeedMph = calculateManualSpeedMph(lastCoord, incomingCoord)
    const nextSpeedMph = gpsSpeedMph ?? manualSpeedMph


    const isPoorAccuracy =
      typeof incomingCoord.accuracy === "number" &&
      incomingCoord.accuracy > MAX_GPS_ACCURACY_METERS


    const isTinyMovement = deltaMiles < TINY_MOVEMENT_MILES
    const isLowSpeed =
      nextSpeedMph !== null && nextSpeedMph < PARKED_SPEED_THRESHOLD_MPH


    if (nextSpeedMph !== null) {
      // isTinyMovement is only a valid reason to zero out the MANUAL
      // (haversine-derived) fallback speed, where a near-zero position
      // delta directly implies near-zero average speed over the interval.
      // It is NOT a valid reason to zero out native GPS speed: that's a
      // direct (typically Doppler-based) velocity measurement from the
      // device's GPS chip, independent of the position fix math. A real
      // example where these two diverge: driving through a tight turn or
      // roundabout, where actual distance traveled is real but the
      // straight-line haversine delta between two fixes can be small â€”
      // the car is genuinely moving, GPS speed correctly reflects that,
      // but this position-delta heuristic would wrongly zero it out.
      // isPoorAccuracy and isLowSpeed still apply regardless of source â€”
      // those check accuracy and the resulting speed value itself, not
      // position delta, so they're valid universal guards.
      const shouldForceParkedSpeedToZero =
        isPoorAccuracy ||
        isLowSpeed ||
        (gpsSpeedMph === null && isTinyMovement)

      currentSpeed = shouldForceParkedSpeedToZero ? 0 : nextSpeedMph
      lastValidSpeedAt = now
    } else if (
      lastValidSpeedAt === null ||
      now - lastValidSpeedAt > SPEED_UNAVAILABLE_STALE_MS
    ) {
      // A coord arrived, but neither native GPS speed nor the manual
      // distance/time derivation could produce a value from it (e.g. the
      // device omitted position.coords.speed for this fix, or the gap
      // between fixes fell outside calculateManualSpeedMph's 1-15s
      // window). Previously currentSpeed was left completely untouched
      // in this case â€” this branch didn't exist, and the "no coord at
      // all" staleness check below never applies when a coord DID
      // arrive â€” so a stale nonzero reading could persist indefinitely
      // as long as some coord kept arriving each poll, even if none of
      // them yielded a usable speed. Only zero out after a short window
      // so one isolated missing-speed sample doesn't cause visible
      // flicker; the smoothing in useSmoothedSpeed animates the drop.
      currentSpeed = 0
    }
  } else {
    const gpsSpeedMph = calculateGpsSpeedMph(incomingCoord)


    const isPoorAccuracy =
      typeof incomingCoord.accuracy === "number" &&
      incomingCoord.accuracy > MAX_GPS_ACCURACY_METERS


    if (gpsSpeedMph !== null) {
      currentSpeed =
        isPoorAccuracy || gpsSpeedMph < PARKED_SPEED_THRESHOLD_MPH
          ? 0
          : gpsSpeedMph
      lastValidSpeedAt = now
    } else if (
      lastValidSpeedAt === null ||
      now - lastValidSpeedAt > SPEED_UNAVAILABLE_STALE_MS
    ) {
      // Same staleness guard as above, applied here for symmetry: this
      // branch runs when there's no lastCoord to derive a manual fallback
      // from (typically the very first coord of a fresh drive, where
      // currentSpeed already starts at 0 from createInitialSession() â€”
      // but keeping this check here too guards against any future path
      // that could clear lastCoord while leaving currentSpeed nonzero).
      currentSpeed = 0
    }
  }


  startCoord = startCoord ?? incomingCoord
  lastCoord = incomingCoord


  const lastTrailPoint = routeTrail.at(-1)


  const isDuplicate =
    lastTrailPoint?.lat === incomingCoord.lat &&
    lastTrailPoint?.lng === incomingCoord.lng


  routeTrail = isDuplicate
    ? routeTrail
    : [...routeTrail, incomingCoord].slice(-MAX_ROUTE_POINTS)


  location = {
    latitude: incomingCoord.lat,
    longitude: incomingCoord.lng,
  }
} else {
  const lastFixAt = lastCoord?.at ?? null


  if (
    typeof lastFixAt !== "number" ||
    now - lastFixAt > SPEED_STALE_AFTER_MS
  ) {
    currentSpeed = 0
  }
}



          return {
            session: {
              ...next,
              liveMiles,
              currentSpeed,
              lastValidSpeedAt,
              startCoord,
              lastCoord,
              routeTrail,
              location,
              lastUpdated: now,
            },
          }
        })
      },


      setWeather: (weather) => {
        set((state) => ({
          session: {
            ...state.session,
            weather,
            lastUpdated: Date.now(),
          },
        }))
      },


      setOutsideTemp: (temperatureF, updatedAt = Date.now()) => {
        set((state) => ({
          session: {
            ...state.session,
            outsideTempF:
              typeof temperatureF === "number" && Number.isFinite(temperatureF)
                ? temperatureF
                : null,
            outsideTempUpdatedAt:
              typeof updatedAt === "number" && Number.isFinite(updatedAt)
                ? updatedAt
                : Date.now(),
            lastUpdated: Date.now(),
          },
        }))
      },


      appendRoutePoint: (coord) => {
        get().tick(coord, Date.now())
      },


      clearRoute: () => {
        set((state) => ({
          session: {
            ...state.session,
            routeTrail: [],
            liveMiles: 0,
            currentSpeed: 0,
            lastValidSpeedAt: null,
            startCoord: null,
            lastCoord: null,
            currentMode: "unverified",
            solarStatus: "unverified",
            lastUpdated: Date.now(),
          },
        }))
      },


      getElapsedSeconds: () => Math.floor((get().getActiveDurationMs() ?? 0) / 1_000),


      getDayNightSeconds: () => {
        const session = get().session


        const flushed =
          session.isActive && session.isRunning
            ? flushSessionToNow(session, Date.now())
            : session


        return {
          daySeconds: Math.floor(flushed.dayMs / 1_000),
          nightSeconds: Math.floor(flushed.nightMs / 1_000),
          unverifiedSeconds: Math.floor(flushed.unverifiedMs / 1_000),
        }
      },


      getCurrentMode: () => {
        const session = get().session
        const coord = session.lastCoord ?? session.startCoord


        if (!session.isActive || !session.isRunning || !coord) {
          return session.currentMode
        }


        return getCurrentSolarMode(new Date(), coord.lat, coord.lng)
      },


      _tickInterval: null,
      _appStateListener: null,
      _tickGeneration: 0,


      startGlobalTick: () => {
        if (!isBrowser() || get()._tickInterval !== null) return


        // Increment generation so a listener registration promise that
        // resolves after a stopâ†’startâ†’stop cycle can detect it's stale
        // and clean itself up instead of leaking.
        const myGeneration = get()._tickGeneration + 1
        set({ _tickGeneration: myGeneration })


        const intervalId = window.setInterval(() => {
          const session = get().session


          if (!session.isActive || !session.isRunning) {
            get().stopGlobalTick()
            return
          }


          get().tick(undefined, Date.now())
        }, GLOBAL_TICK_MS)


        set({ _tickInterval: intervalId })


        CapacitorApp.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) return


          const session = get().session


          if (session.isActive && session.isRunning) {
            get().tick(undefined, Date.now())
          }
        }).then((handle) => {
          // If the tick loop was stopped/restarted while this promise was
          // pending, or the generation has moved on, this listener is
          // stale â€” remove it immediately rather than leaving it attached.
          if (
            get()._tickInterval === null ||
            get()._tickGeneration !== myGeneration
          ) {
            void handle.remove()
            return
          }


          set({
            _appStateListener: () => {
              void handle.remove()
            },
          })
        })
      },


      stopGlobalTick: () => {
        // Bump generation immediately so any in-flight addListener promise
        // from a previous startGlobalTick() call knows it's now stale.
        set({ _tickGeneration: get()._tickGeneration + 1 })


        const intervalId = get()._tickInterval


        if (isBrowser() && intervalId !== null) {
          window.clearInterval(intervalId)
        }


        const removeListener = get()._appStateListener


        if (removeListener) {
          removeListener()
        }


        set({
          _tickInterval: null,
          _appStateListener: null,
        })
      },
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() =>
        isBrowser() ? localStorage : noopStorage
      ),
      // Bumped 14 -> 15: added session.lastValidSpeedAt. Zustand's persist
      // only runs migrate() (which normalizes/defaults missing fields to
      // null via normalizeSession()) when the stored version differs from
      // this one. Without this bump, existing localStorage data from
      // before this field existed would be merged in as-is, leaving
      // lastValidSpeedAt as `undefined` rather than `null` â€” and
      // `now - undefined` is NaN, which silently defeats the new
      // staleness check's comparison (NaN > threshold is always false)
      // for any drive resumed from old persisted state.
      version: 15,
      partialize: (state) => ({
        session: {
          ...state.session,
          // Exclude the raw GPS breadcrumb trail from persisted storage.
          // Up to 500 precise lat/lng points sitting in plaintext
          // localStorage between app sessions is a real privacy exposure
          // for a minor's driving data, and it isn't needed for resume â€”
          // DriveTrackingService.kt already writes the durable, final
          // point history to the app database via DrivePointEntity. Only
          // the single lastCoord/startCoord (needed to resume solar-mode
          // calculations) are kept.
          routeTrail: [],
        },
      }),
      migrate: (persisted: unknown) => {
        const raw = persisted as { session?: unknown } | null


        return {
          session: normalizeSession(raw?.session),
        }
      },
      onRehydrateStorage: () => (state) => {
        if (
          !Capacitor.isNativePlatform() &&
          state?.session.isActive && state.session.isRunning
        ) {
          state.tick(undefined, Date.now())
          state.startGlobalTick()
        }
      },
    }
  )
)


export function resetActiveDriveStore(): void {
  useActiveDriveStore.getState().hardReset()
  void useActiveDriveStore.persist.clearStorage()
}
