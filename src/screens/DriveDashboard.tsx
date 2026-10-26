// C:\Dev\NJDRIVE50\src\screens\DriveDashboard.tsx
import { useEffect, useRef, useState } from "react"
import { useCompass } from "../hooks/useCompass"
import { Speedometer } from "../components/speedometer/Speedometer"


interface DriveDashboardProps {
  formattedTimer: string
  isNightMode: boolean
  onMinimize: () => void
  currentSpeed?: number | null
  gpsHeading?: number | null
  liveMiles?: number | null
  outsideTempF?: number | null
  isRunning?: boolean
  hasActiveDrive?: boolean
  onStart?: () => void
  onPause?: () => void
  onResume?: () => void
  onEnd?: () => void
}

const STAR_POSITIONS = Array.from({ length: 52 }, (_, index) => ({
  id: index,
  top: `${(index * 37 + 11) % 62}%`,
  left: `${(index * 61 + 7) % 100}%`,
  opacity: 0.3 + ((index * 19) % 70) / 100,
  size: index % 5 === 0 ? 3 : 2,
}))

export default function DriveDashboard({
  formattedTimer,
  isNightMode,
  onMinimize,
  currentSpeed = null,
  gpsHeading = null,
  liveMiles = 0,
  outsideTempF = null,
  isRunning = false,
  hasActiveDrive = false,
  onStart,
  onPause,
  onResume,
  onEnd,
}: DriveDashboardProps) {
  const [isLandscape, setIsLandscape] = useState(
    typeof window !== "undefined" && window.innerWidth > window.innerHeight
  )
  const [isCompassPopoverOpen, setIsCompassPopoverOpen] = useState(false)
  const compassPopoverRef = useRef<HTMLDivElement | null>(null)

  const {
    cardinal: directionLetter,
    rawHeading,
    needsCalibration,
  } = useCompass({
    gpsHeading,
    speedMph: currentSpeed,
  })

  const displaySpeed =
  typeof currentSpeed === "number" && Number.isFinite(currentSpeed)
    ? Math.max(0, currentSpeed)
    : 0

  useEffect(() => {
    const updateOrientation = () => {
      setIsLandscape(window.innerWidth > window.innerHeight)
    }

    window.addEventListener("resize", updateOrientation)
    window.addEventListener("orientationchange", updateOrientation)

    return () => {
      window.removeEventListener("resize", updateOrientation)
      window.removeEventListener("orientationchange", updateOrientation)
    }
  }, [])

  useEffect(() => {
    if (!needsCalibration) {
      setIsCompassPopoverOpen(false)
    }
  }, [needsCalibration])

  useEffect(() => {
    if (!isCompassPopoverOpen) return

    const handlePointerDown = (event: PointerEvent) => {
      if (
        compassPopoverRef.current &&
        !compassPopoverRef.current.contains(event.target as Node)
      ) {
        setIsCompassPopoverOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsCompassPopoverOpen(false)
      }
    }

    document.addEventListener("pointerdown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isCompassPopoverOpen])

  const roundedHeading = rawHeading === null ? null : Math.round(rawHeading)

  const temperatureLabel =
    typeof outsideTempF === "number" && Number.isFinite(outsideTempF)
      ? `${Math.round(outsideTempF)}\u00B0F`
      : "--\u00B0F"

  const modeLabel = isNightMode ? "Night Driving" : "Day Driving"

  const screenBg = isNightMode
    ? "linear-gradient(180deg, #101d45 0%, #0a1330 100%)"
    : "linear-gradient(180deg, #3a7bd5 0%, #1c4f9c 100%)"

  const pageBg = isNightMode
    ? "radial-gradient(ellipse at 50% 0%, #0d1b3d 0%, #050914 72%)"
    : "linear-gradient(180deg, #4ea8ff 0%, #8fd3ff 60%, #cbeaff 100%)"

  const compassWarning = needsCalibration ? (
    <div ref={compassPopoverRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setIsCompassPopoverOpen((open) => !open)}
        aria-label="Compass calibration information"
        aria-expanded={isCompassPopoverOpen}
        aria-controls="compass-calibration-popover"
        className="inline-flex min-h-8 min-w-8 touch-manipulation items-center justify-center rounded-full text-yellow-300 transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-yellow-200/80 active:scale-95"
      >
        <span aria-hidden="true">{"\u26A0\uFE0F"}</span>
      </button>

      {isCompassPopoverOpen && (
        <div
          id="compass-calibration-popover"
          role="dialog"
          aria-label="Compass calibration information"
          className="absolute left-0 top-full z-[130] mt-2 w-64 rounded-xl border border-yellow-200/40 bg-[#071334]/95 p-3 text-left text-xs font-medium leading-relaxed text-white shadow-xl backdrop-blur-md"
        >
          <p className="font-bold text-yellow-200">Compass needs calibration</p>
          <p className="mt-1 text-white/90">
            Move your phone in a figure-8 motion away from magnets, metal
            mounts, chargers, or speakers.
          </p>
          <p className="mt-2 text-white/75">
            Drive time and distance tracking are not affected.
          </p>
          <button
            type="button"
            onClick={() => setIsCompassPopoverOpen(false)}
            className="mt-3 min-h-8 rounded-md bg-white/10 px-2.5 py-1 text-xs font-bold text-white transition hover:bg-white/20 active:scale-95"
          >
            Got it
          </button>
        </div>
      )}
    </div>
  ) : null

  const topBar = (
    <div className="grid w-full grid-cols-3 items-center text-sm font-bold sm:text-base">
      <span className="flex items-center gap-1 justify-self-start text-white">
        {directionLetter}
        {compassWarning}
      </span>

      <span className="justify-self-center text-[10px] font-bold uppercase tracking-[0.15em] text-white/75 sm:text-xs">
        Vehicle Speed
      </span>

      <span className="justify-self-end text-[#f9c80e]">{temperatureLabel}</span>
    </div>
  )

  const portraitActionButtons = (
    <div className="w-full">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onStart}
          disabled={hasActiveDrive}
          className="min-h-11 touch-manipulation rounded-lg border-2 border-green-300/60 bg-green-600 px-1 py-2 text-xs font-bold text-white shadow-md transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
        >
          Start
        </button>

        <button
          type="button"
          onClick={onPause}
          disabled={!hasActiveDrive || !isRunning}
          className="min-h-11 touch-manipulation rounded-lg border-2 border-yellow-200/60 bg-yellow-400 px-1 py-2 text-xs font-bold text-[#08194A] shadow-md transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
        >
          Pause
        </button>

        <button
          type="button"
          onClick={onResume}
          disabled={!hasActiveDrive || isRunning}
          className="min-h-11 touch-manipulation rounded-lg border-2 border-blue-200/60 bg-blue-500 px-1 py-2 text-xs font-bold text-white shadow-md transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
        >
          Resume
        </button>
      </div>

      <button
        type="button"
        onClick={onEnd}
        disabled={!hasActiveDrive}
        className="mx-auto mt-2 block min-h-11 w-[min(100%,18rem)] touch-manipulation rounded-lg border-2 border-red-300/60 bg-red-600 px-5 py-2 text-sm font-bold text-white shadow-md transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
      >
        End Drive
      </button>
    </div>
  )

  const landscapeActionButtons = (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-4 gap-2">
      <button
        type="button"
        onClick={onStart}
        disabled={hasActiveDrive}
        className="min-h-7 touch-manipulation rounded-lg border-2 border-green-300/60 bg-green-600 px-1.5 py-0.5 text-[10px] font-bold text-white transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Start
      </button>

      <button
        type="button"
        onClick={onPause}
        disabled={!hasActiveDrive || !isRunning}
        className="min-h-7 touch-manipulation rounded-lg border-2 border-yellow-200/60 bg-yellow-400 px-1.5 py-0.5 text-[10px] font-bold text-[#08194A] transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Pause
      </button>

      <button
        type="button"
        onClick={onResume}
        disabled={!hasActiveDrive || isRunning}
        className="min-h-7 touch-manipulation rounded-lg border-2 border-blue-200/60 bg-blue-500 px-1.5 py-0.5 text-[10px] font-bold text-white transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Resume
      </button>

      <button
        type="button"
        onClick={onEnd}
        disabled={!hasActiveDrive}
        className="min-h-7 touch-manipulation rounded-lg border-2 border-red-300/60 bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
      >
        End Drive
      </button>
    </div>
  )

  const dashboardContent = isLandscape ? (
    <div
      className="
        grid h-full w-full
        grid-cols-[minmax(4rem,1fr)_minmax(8rem,1.3fr)_minmax(5rem,1fr)]
        grid-rows-[auto_1fr_auto]
        gap-x-[clamp(0.25rem,0.75vw,0.75rem)]
        pl-[max(0.5rem,env(safe-area-inset-left))]
        pr-[max(0.5rem,env(safe-area-inset-right))]
        pt-[max(0.25rem,env(safe-area-inset-top))]
        pb-[max(0.25rem,env(safe-area-inset-bottom))]
        text-white
      "
    >
      <div className="col-span-3 flex items-center justify-between border-b border-white/15 pb-[clamp(0.2rem,0.8dvh,0.4rem)]">
        <div className="flex items-center gap-1 text-[clamp(0.7rem,2dvh,1rem)] font-black">
          {directionLetter}
          {compassWarning}
        </div>

        <div className="text-center">
          <p className="text-[clamp(0.5rem,1.6dvh,0.7rem)] font-bold uppercase tracking-[0.12em] text-white/70">
            Vehicle Speed
          </p>
        </div>

        <div className="text-[clamp(0.7rem,2dvh,1rem)] font-black text-[#f9c80e]">
          {temperatureLabel}
        </div>
      </div>

      <div className="row-start-2 flex min-w-0 flex-col items-center justify-center border-r border-white/15 pr-[clamp(0.25rem,0.75vw,0.75rem)] text-center">
        <p className="text-[clamp(0.5rem,1.6dvh,0.7rem)] font-bold uppercase tracking-[0.12em] text-white/60">
          Direction
        </p>

        <p className="mt-0.5 text-[clamp(1.6rem,8dvh,3.5rem)] font-black leading-none">
          {directionLetter}
        </p>

        <p className="mt-1 text-[clamp(0.6rem,1.8dvh,0.85rem)] font-semibold leading-tight text-white/80">
          {roundedHeading === null
            ? "Compass unavailable"
            : `${roundedHeading}\u00B0 heading`}
        </p>

        {needsCalibration && (
          <button
            type="button"
            onClick={() => setIsCompassPopoverOpen((open) => !open)}
            aria-expanded={isCompassPopoverOpen}
            aria-controls="compass-calibration-popover"
            className="mt-1 touch-manipulation text-[clamp(0.55rem,1.6dvh,0.75rem)] font-semibold text-yellow-300 underline decoration-yellow-300/60 underline-offset-2 transition active:scale-95"
          >
            Compass needs calibration
          </button>
        )}
      </div>

      <div className="row-start-2 flex min-w-0 flex-col items-center justify-center text-center">
        <Speedometer speedMph={displaySpeed} variant="landscape" />

        <div className="mt-2 flex flex-col items-center text-center">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/55">
            Trip Distance
          </p>
          <p className="mt-0.5 whitespace-nowrap text-[clamp(0.8rem,2.2dvh,1.05rem)] font-extrabold tabular-nums text-white/90">
            {liveMiles === null ? "—" : liveMiles.toFixed(1)}
            <span className="ml-1 text-[0.6rem] font-bold text-white/65">
              mi
            </span>
          </p>
        </div>

        <p className="mt-1 whitespace-nowrap text-[clamp(1.1rem,5dvh,2.4rem)] font-extrabold tracking-wide text-[#ffd700] tabular-nums drop-shadow-md">
          {formattedTimer}
        </p>

        <div className="mt-1 flex items-center gap-1 text-center text-[clamp(0.75rem,2.2dvh,1.1rem)] font-semibold text-white/90">
          <span aria-hidden="true">{isNightMode ? "\uD83C\uDF19" : "\u2600\uFE0F"}</span>
          <span>{modeLabel}</span>
        </div>
      </div>

      <div className="row-start-2 flex min-w-0 flex-col items-center justify-center border-l border-white/15 pl-[clamp(0.25rem,0.75vw,0.75rem)] text-center">
        <button
          type="button"
          onClick={onMinimize}
          className="mb-2 min-h-7 touch-manipulation rounded-full bg-black/30 px-3 py-1 text-[10px] font-semibold text-white backdrop-blur-md transition active:scale-95"
        >
          Minimize
        </button>

        <p className="text-[clamp(0.5rem,1.6dvh,0.7rem)] font-bold uppercase tracking-[0.12em] text-white/60">
          Outside Temp
        </p>

        <p className="mt-0.5 whitespace-nowrap text-[clamp(1.6rem,8dvh,3.5rem)] font-black leading-none text-[#f9c80e]">
          {temperatureLabel}
        </p>

        <p className="mt-1 text-[clamp(0.6rem,1.8dvh,0.85rem)] font-semibold leading-tight text-white/80">
          Local conditions
        </p>
      </div>

      <div className="col-span-3 row-start-3 border-t border-white/15 pt-[clamp(0.2rem,0.8dvh,0.4rem)]">
        {landscapeActionButtons}
      </div>
    </div>
  ) : (
    <div className="flex h-full min-h-0 w-full flex-col items-center justify-between text-white">
      {topBar}

      <div className="h-px w-full shrink-0 bg-white/15" />

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-1">
        <Speedometer speedMph={displaySpeed} variant="portrait" />

        <div className="mt-2 flex flex-col items-center text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/60 sm:text-[11px]">
            Trip Distance
          </p>
          <p className="mt-0.5 whitespace-nowrap text-[clamp(1rem,4vw,1.5rem)] font-extrabold tabular-nums text-white">
            {liveMiles === null ? "—" : liveMiles.toFixed(1)}
            <span className="ml-1 text-xs font-bold text-white/70">mi</span>
          </p>
        </div>

        <p className="mt-1 text-[clamp(1.25rem,5vw,2.25rem)] font-extrabold tracking-wide text-[#ffd700] tabular-nums drop-shadow-md">
          {formattedTimer}
        </p>

        <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-white/90 sm:text-base">
          <span aria-hidden="true">{isNightMode ? "\uD83C\uDF19" : "\u2600\uFE0F"}</span>
          <span>{modeLabel}</span>
        </div>
      </div>

      <div className="h-px w-full shrink-0 bg-white/15" />

      <div className="w-full pt-2">{portraitActionButtons}</div>
    </div>
  )

  return (
    <div
      className={`fixed inset-0 z-[100] flex h-[100dvh] w-screen items-center justify-center overflow-hidden ${
        isLandscape ? "p-0" : "px-3 py-3"
      }`}
      style={{
        background: pageBg,
        paddingTop: isLandscape
          ? 0
          : "max(0.75rem, env(safe-area-inset-top))",
        paddingRight: isLandscape
          ? 0
          : "max(0.75rem, env(safe-area-inset-right))",
        paddingBottom: isLandscape
          ? 0
          : "max(0.75rem, env(safe-area-inset-bottom))",
        paddingLeft: isLandscape
          ? 0
          : "max(0.75rem, env(safe-area-inset-left))",
      }}
    >
      {!isLandscape && (
        <button
          type="button"
          onClick={onMinimize}
          className="absolute right-[max(0.5rem,env(safe-area-inset-right))] top-[max(0.25rem,env(safe-area-inset-top))] z-[110] min-h-8 touch-manipulation rounded-full bg-black/30 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md transition active:scale-95 sm:min-h-10 sm:px-4 sm:py-1.5 sm:text-sm"
        >
          Minimize
        </button>
      )}

      {isNightMode && (
        <div className="pointer-events-none absolute inset-0 opacity-70">
          {STAR_POSITIONS.map((star) => (
            <span
              key={star.id}
              className="absolute rounded-full bg-white"
              style={{
                top: star.top,
                left: star.left,
                width: star.size,
                height: star.size,
                opacity: star.opacity,
              }}
            />
          ))}
        </div>
      )}

      {isLandscape ? (
        <div
          className="relative z-10 h-full w-full overflow-hidden"
          style={{ background: screenBg }}
        >
          {dashboardContent}
        </div>
      ) : (
        <div
          className="relative z-10 flex h-[min(88dvh,44rem)] w-full max-w-sm overflow-hidden rounded-[2rem] border-[6px] border-[#12131a] px-6 py-7 shadow-[0_20px_60px_rgba(0,0,0,0.5)]"
          style={{ background: screenBg }}
        >
          {dashboardContent}
        </div>
      )}
    </div>
  )
}
