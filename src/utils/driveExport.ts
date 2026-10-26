import type { DriveEntry } from "../state/driveStore"

export type ExportVerification = "Verified" | "Estimated" | "Unverified" | "Needs review"

export type DriveExportRow = {
  id: string
  start: string
  end: string
  totalHours: number
  dayHours: number
  nightHours: number
  unverifiedHours: number
  miles: number
  lighting: string
  verification: ExportVerification
}

export type DriveExportTotals = {
  totalHours: number
  dayHours: number
  nightHours: number
  unverifiedHours: number
  totalMiles: number
}

const safeNumber = (value: unknown): number => {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, number) : 0
}

export const formatHoursValue = (hours: number): string => safeNumber(hours).toFixed(2)
export const formatHoursLabel = (hours: number): string => `${formatHoursValue(hours)} hrs`

export function formatExportDate(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return "--"
  return date.toLocaleString("en-US", {
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit",
    hour12: true, timeZoneName: "short",
  }).replace(/[\u00A0\u202F]/g, " ")
}

export function makeExportFilename(kind: "pdf" | "csv", date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `NJDrive50_Log_${day}_${time}.${kind}`
}

/** Read saved values only. Never round or mutate the drive history. */
export function buildExportRows(
  drives: readonly DriveEntry[],
  isVerified: (drive: DriveEntry) => boolean
): DriveExportRow[] {
  return drives.map((drive) => {
    const totalHours = safeNumber(drive.totalDurationHours)
    const dayHours = safeNumber(drive.dayDurationHours)
    const verifiedNight = safeNumber(drive.verifiedNightDurationHours)
    // Preserve the app's existing effective-night selection.
    const nightHours = verifiedNight > 0 ? verifiedNight : safeNumber(drive.nightDurationHours)
    const explicitUnverified = safeNumber(drive.unverifiedDurationHours)
    // Older entries may lack a bucket for time that was not classified.
    const remainder = Math.max(totalHours - dayHours - nightHours, 0)
    const unverifiedHours = Math.max(explicitUnverified, remainder > 1e-7 ? remainder : 0)
    const hasInconsistentBuckets =
      dayHours + nightHours + unverifiedHours - totalHours > 1e-7

    let verification: ExportVerification
    if (drive.needsReview === true || hasInconsistentBuckets) {
      verification = "Needs review"
    } else if (isVerified(drive)) {
      verification = "Verified"
    } else if (drive.nightCalcMode === "unverified" || unverifiedHours > 1e-7) {
      verification = "Unverified"
    } else {
      verification = "Estimated"
    }

    const lighting = dayHours > 0 && nightHours > 0 ? "Mixed"
      : nightHours > 0 ? "Night"
      : dayHours > 0 ? "Day"
      : totalHours > 0 ? "Unclassified" : "--"

    return {
      id: drive.id,
      start: formatExportDate(drive.startTime),
      end: formatExportDate(drive.endTime),
      totalHours, dayHours, nightHours, unverifiedHours,
      miles: safeNumber(drive.miles), lighting, verification,
    }
  })
}

export function getExportTotals(rows: readonly DriveExportRow[]): DriveExportTotals {
  return rows.reduce((total, row) => ({
    totalHours: total.totalHours + row.totalHours,
    dayHours: total.dayHours + row.dayHours,
    nightHours: total.nightHours + row.nightHours,
    unverifiedHours: total.unverifiedHours + row.unverifiedHours,
    totalMiles: total.totalMiles + row.miles,
  }), { totalHours: 0, dayHours: 0, nightHours: 0, unverifiedHours: 0, totalMiles: 0 })
}

const csvEscape = (value: string | number): string => `"${String(value).replace(/"/g, '""')}"`

/** Numeric cells retain the full JavaScript number, rather than display rounding. */
export function buildExportCsv(rows: readonly DriveExportRow[]): string {
  const header = [
    "Start Time", "End Time", "Active Hours", "Day Hours", "Night Hours",
    "Unclassified Hours", "Verification Status", "Miles", "Lighting",
  ]
  const lines = rows.map((row) => [
    row.start, row.end, row.totalHours, row.dayHours, row.nightHours,
    row.unverifiedHours, row.verification, row.miles, row.lighting,
  ].map(csvEscape).join(","))
  // BOM improves UTF-8 recognition in spreadsheet applications.
  return "\uFEFF" + [header.map(csvEscape).join(","), ...lines].join("\r\n") + "\r\n"
}
