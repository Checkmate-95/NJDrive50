// src/hooks/useCompass.ts
import { useEffect, useRef, useState } from "react"
import { Capacitor } from "@capacitor/core"
import {
  CapgoCompass,
  CompassAccuracy,
  type AccuracyChangeEvent,
  type HeadingChangeEvent,
} from "@capgo/capacitor-compass"

// Approximate New Jersey declination. Android supplies magnetic headings;
// GPS and the plugin's iOS implementation already supply true headings.
const DEFAULT_DECLINATION = -13
const DEFAULT_GPS_HEADING_THRESHOLD_MPH = 2
const MAGNETOMETER_SMOOTHING_ALPHA = 0.4
const LOW_ACCURACY_SMOOTHING_ALPHA = 0.12
const SMOOTHING_INTERVAL_MS = 100

type Cardinal = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW"
type ListenerHandle = { remove: () => Promise<void> }
type SensorReading = {
  heading: number | null
  accuracy: CompassAccuracy
}

const DIRECTIONS: readonly Cardinal[] = [
  "N", "NE", "E", "SE", "S", "SW", "W", "NW",
]

function normalizeHeadingDegrees(value: number): number {
  return ((value % 360) + 360) % 360
}

function isValidHeading(value: unknown): value is number {
  // Reject unavailable values such as -1 instead of converting them to north.
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 360
  )
}

function shortestDifference(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180
}

function headingToCardinal(heading: number): Cardinal {
  const index = Math.floor((normalizeHeadingDegrees(heading) + 22.5) / 45) % 8
  return DIRECTIONS[index] ?? "N"
}

// Share one native sensor session between hook consumers. Serialize setup and
// shutdown so a previous cleanup cannot stop a newly mounted dashboard.
const sensorSubscribers = new Set<(reading: SensorReading) => void>()
let latestSensorReading: SensorReading = {
  heading: null,
  accuracy: CompassAccuracy.UNKNOWN,
}
let stopNativeSession: (() => Promise<void>) | null = null
let nativeLifecycle: Promise<void> = Promise.resolve()

function publishSensorReading(reading: SensorReading) {
  latestSensorReading = reading
  for (const subscriber of sensorSubscribers) subscriber(reading)
}

async function ignoreCleanupFailure(operation: () => Promise<void>) {
  try {
    await operation()
  } catch {
    // Cleanup must continue even if one plugin operation fails.
  }
}

async function startNativeSession(): Promise<() => Promise<void>> {
  let active = true
  let headingHandle: ListenerHandle | null = null
  let accuracyHandle: ListenerHandle | null = null
  let accuracyRevision = 0
  const isAndroid = Capacitor.getPlatform() === "android"

  const cleanup = async () => {
    active = false
    await ignoreCleanupFailure(() => CapgoCompass.stopListening())
    if (isAndroid) {
      await ignoreCleanupFailure(() => CapgoCompass.unwatchAccuracy())
    }
    const handles = [headingHandle, accuracyHandle]
    await Promise.all(
      handles.map(async (handle) => {
        if (handle) await ignoreCleanupFailure(() => handle.remove())
      })
    )
  }

  const updateAccuracy = (accuracy: CompassAccuracy) => {
    if (!active) return
    accuracyRevision += 1
    publishSensorReading({
      heading:
        accuracy === CompassAccuracy.UNRELIABLE
          ? null
          : latestSensorReading.heading,
      accuracy,
    })
  }

  try {
    // Attach listeners before starting sensors or accuracy monitoring. The
    // plugin may emit its initial accuracy immediately from watchAccuracy().
    headingHandle = await CapgoCompass.addListener(
      "headingChange",
      (event: HeadingChangeEvent) => {
        if (
          !active ||
          !isValidHeading(event.value) ||
          latestSensorReading.accuracy === CompassAccuracy.UNRELIABLE
        ) {
          return
        }
        publishSensorReading({
          ...latestSensorReading,
          heading: normalizeHeadingDegrees(event.value),
        })
      }
    )

    if (isAndroid) {
      try {
        accuracyHandle = await CapgoCompass.addListener(
          "accuracyChange",
          (event: AccuracyChangeEvent) => updateAccuracy(event.accuracy)
        )
        await CapgoCompass.watchAccuracy()
      } catch {
        // Keep heading support on devices without accuracy monitoring.
      }
    }

    await CapgoCompass.startListening({
      minInterval: 100,
      minHeadingChange: 1,
    })

    if (isAndroid) {
      try {
        const revisionBeforeQuery = accuracyRevision
        const result = await CapgoCompass.getAccuracy()
        // Do not overwrite a newer accuracy event with an older response.
        if (active && accuracyRevision === revisionBeforeQuery) {
          updateAccuracy(result.accuracy)
        }
      } catch {
        // Accuracy events can still provide updates if the query is unavailable.
      }
    }

    return cleanup
  } catch (error) {
    await cleanup()
    throw error
  }
}

function reconcileNativeSession() {
  nativeLifecycle = nativeLifecycle
    .then(async () => {
      if (sensorSubscribers.size > 0 && !stopNativeSession) {
        publishSensorReading({
          heading: null,
          accuracy: CompassAccuracy.UNKNOWN,
        })
        stopNativeSession = await startNativeSession()
      }

      if (sensorSubscribers.size === 0 && stopNativeSession) {
        const stop = stopNativeSession
        stopNativeSession = null
        await stop()
        latestSensorReading = {
          heading: null,
          accuracy: CompassAccuracy.UNKNOWN,
        }
      }
    })
    .catch((error: unknown) => {
      console.error("Compass setup failed:", error)
    })
}

function subscribeToCompass(subscriber: (reading: SensorReading) => void) {
  sensorSubscribers.add(subscriber)
  subscriber(latestSensorReading)
  reconcileNativeSession()

  return () => {
    sensorSubscribers.delete(subscriber)
    reconcileNativeSession()
  }
}

export type UseCompassResult = {
  cardinal: Cardinal | "--"
  needsCalibration: boolean
  rawHeading: number | null
  headingSource: "gps" | "magnetometer"
}

export function useCompass({
  declination = DEFAULT_DECLINATION,
  gpsHeading = null,
  speedMph = null,
  gpsHeadingThresholdMph = DEFAULT_GPS_HEADING_THRESHOLD_MPH,
}: {
  declination?: number
  gpsHeading?: number | null
  speedMph?: number | null
  gpsHeadingThresholdMph?: number
} = {}): UseCompassResult {
  const [sensorReading, setSensorReading] = useState<SensorReading>({
    heading: null,
    accuracy: CompassAccuracy.UNKNOWN,
  })
  const [magneticHeading, setMagneticHeading] = useState<number | null>(null)
  const smoothedMagneticRef = useRef<number | null>(null)

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    return subscribeToCompass(setSensorReading)
  }, [])

  useEffect(() => {
    const target = sensorReading.heading
    if (target === null || sensorReading.accuracy === CompassAccuracy.UNRELIABLE) {
      smoothedMagneticRef.current = null
      setMagneticHeading(null)
      return
    }

    const alpha =
      sensorReading.accuracy === CompassAccuracy.LOW
        ? LOW_ACCURACY_SMOOTHING_ALPHA
        : MAGNETOMETER_SMOOTHING_ALPHA
    let timer: ReturnType<typeof setTimeout> | undefined

    const step = () => {
      const previous = smoothedMagneticRef.current
      const difference = previous === null ? 0 : shortestDifference(previous, target)
      const next =
        previous === null || Math.abs(difference) <= 0.5
          ? target
          : normalizeHeadingDegrees(previous + alpha * difference)

      smoothedMagneticRef.current = next
      setMagneticHeading(next)

      // Finish moving toward the target even if the plugin stops emitting
      // events because the phone is now pointing in a constant direction.
      if (next !== target) {
        timer = setTimeout(step, SMOOTHING_INTERVAL_MS)
      }
    }

    step()
    return () => {
      if (timer !== undefined) clearTimeout(timer)
    }
  }, [sensorReading.heading, sensorReading.accuracy])

  const threshold =
    Number.isFinite(gpsHeadingThresholdMph) && gpsHeadingThresholdMph > 0
      ? gpsHeadingThresholdMph
      : DEFAULT_GPS_HEADING_THRESHOLD_MPH

  const isUsingGps =
    typeof speedMph === "number" &&
    Number.isFinite(speedMph) &&
    speedMph >= threshold &&
    isValidHeading(gpsHeading)

  const correction =
    Capacitor.getPlatform() === "android"
      ? Number.isFinite(declination) ? declination : DEFAULT_DECLINATION
      : 0

  const usableMagneticHeading =
    sensorReading.heading !== null &&
    sensorReading.accuracy !== CompassAccuracy.UNRELIABLE &&
    magneticHeading !== null
      ? normalizeHeadingDegrees(magneticHeading + correction)
      : null

  // GPS is already a true heading. Display it directly; never blend it with
  // the phone's magnetic direction or add magnetic declination to it.
  const rawHeading =
    isUsingGps && isValidHeading(gpsHeading)
      ? normalizeHeadingDegrees(gpsHeading)
      : usableMagneticHeading

  return {
    cardinal: rawHeading === null ? "--" : headingToCardinal(rawHeading),
    needsCalibration:
      !isUsingGps &&
      (sensorReading.accuracy === CompassAccuracy.LOW ||
        sensorReading.accuracy === CompassAccuracy.UNRELIABLE),
    rawHeading,
    headingSource: isUsingGps ? "gps" : "magnetometer",
  }
}