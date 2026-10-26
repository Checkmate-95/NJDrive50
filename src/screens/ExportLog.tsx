import { useMemo, useCallback, useEffect, useRef, useState } from "react"
import type { Dispatch, SetStateAction } from "react"
import type { Screen } from "../App"
import { useDriveHistory, isDriveVerified } from "../state/driveStore"
import { useNav } from "../state/navStore"
import { Filesystem, Directory } from "@capacitor/filesystem"
import { Share } from "@capacitor/share"
import { Capacitor } from "@capacitor/core"
import {
  buildExportRows, getExportTotals, buildExportCsv,
  formatHoursValue, formatHoursLabel, makeExportFilename,
} from "../utils/driveExport"
import type { ExportVerification } from "../utils/driveExport"

type ExportLogProps = { setScreen: Dispatch<SetStateAction<Screen>> }
type ExportKind = "pdf" | "csv"
type StatusState = { type: "success" | "error" | "loading"; title: string; message: string } | null

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = ""
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

const downloadTextFile = (text: string, filename: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8;" }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const statusStyle = (value: ExportVerification): string => {
  if (value === "Verified") return "border-emerald-200 bg-emerald-50 text-emerald-700"
  if (value === "Needs review") return "border-red-200 bg-red-50 text-red-700"
  return "border-amber-200 bg-amber-50 text-amber-800"
}

function StatusBanner({ status, onDismiss }: { status: NonNullable<StatusState>; onDismiss: () => void }) {
  const style = status.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : status.type === "error" ? "border-red-200 bg-red-50 text-red-800"
    : "border-blue-200 bg-blue-50 text-blue-800"
  return (
    <div role={status.type === "error" ? "alert" : "status"}
      aria-live={status.type === "error" ? "assertive" : "polite"}
      className={`rounded-[24px] border px-5 py-4 shadow-sm ${style}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{status.title}</p>
          <p className="mt-1 text-sm">{status.message}</p>
        </div>
        {status.type !== "loading" && (
          <button type="button" onClick={onDismiss} aria-label="Dismiss status message"
            className="min-h-[44px] shrink-0 rounded-lg border border-current/15 bg-white/70 px-3 py-2 text-xs font-semibold">
            Dismiss
          </button>
        )}
      </div>
    </div>
  )
}

export default function ExportLog({ setScreen: _setScreen }: ExportLogProps) {
  const { goBack } = useNav()
  const driveHistory = useDriveHistory()
  const rows = useMemo(() => buildExportRows(driveHistory ?? [], isDriveVerified), [driveHistory])
  const totals = useMemo(() => getExportTotals(rows), [rows])
  const [status, setStatus] = useState<StatusState>(null)
  const [exportingKind, setExportingKind] = useState<ExportKind | null>(null)
  const busyRef = useRef(false)
  const mountedRef = useRef(true)
  const hasDrives = rows.length > 0
  const isExporting = exportingKind !== null

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    if (!status || status.type === "loading") return
    const timeout = window.setTimeout(() => setStatus(null), status.type === "error" ? 9000 : 6000)
    return () => window.clearTimeout(timeout)
  }, [status])

  const exportFile = useCallback(async (kind: ExportKind) => {
    if (!hasDrives || busyRef.current) return
    busyRef.current = true
    const label = kind.toUpperCase()
    setExportingKind(kind)
    setStatus({ type: "loading", title: `Generating ${label}...`, message: "Please wait while your drive log is prepared." })
    try {
      const generatedAt = new Date()
      const filename = makeExportFilename(kind, generatedAt)
      const isNative = Capacitor.isNativePlatform()
      let base64: string
      if (kind === "pdf") {
        const { createDriveExportPdf } = await import("../utils/driveExportPdf")
        const doc = await createDriveExportPdf(rows, totals, generatedAt)
        if (!mountedRef.current) return
        if (!isNative) {
          doc.save(filename)
          setStatus({ type: "success", title: "PDF download requested", message: "Check your browser's downloads for the drive log." })
          return
        }
        base64 = bytesToBase64(new Uint8Array(doc.output("arraybuffer") as ArrayBuffer))
      } else {
        const csv = buildExportCsv(rows)
        if (!isNative) {
          downloadTextFile(csv, filename)
          setStatus({ type: "success", title: "CSV download requested", message: "Check your browser's downloads for the drive log." })
          return
        }
        base64 = bytesToBase64(new TextEncoder().encode(csv))
      }

      const canShare = await Share.canShare()
      if (!mountedRef.current) return
      if (!canShare.value) throw new Error("Sharing is unavailable on this device.")
      const result = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache, recursive: true })
      if (!mountedRef.current) return
      if (!result.uri) throw new Error("No export file URI was returned.")
      await Share.share({
        title: `NJDrive50 Drive Log ${label}`,
        text: `Your supervised driving log ${label} is ready.`,
        files: [result.uri], dialogTitle: `Save or share ${label}`,
      })
      if (mountedRef.current) {
        setStatus({ type: "success", title: `${label} prepared`, message: "The share dialog has closed. Your chosen app handles saving or sending the file." })
      }
    } catch (error) {
      console.error(`${label} export did not finish:`, error)
      if (mountedRef.current) {
        const message = error instanceof Error ? error.message : String(error)
        if (/cancel|dismiss/i.test(message)) {
          setStatus({ type: "success", title: "Sharing canceled", message: "You can export the log again whenever you are ready." })
        } else {
          setStatus({ type: "error", title: `${label} export did not finish`, message: "Could not prepare or share the file. Please try again." })
        }
      }
    } finally {
      busyRef.current = false
      if (mountedRef.current) setExportingKind(null)
    }
  }, [hasDrives, rows, totals])

  const summary = [
    { label: "Saved Drives", value: String(rows.length) },
    { label: "Active Hours", value: formatHoursLabel(totals.totalHours) },
    { label: "Day Hours", value: formatHoursLabel(totals.dayHours) },
    { label: "Night Hours", value: formatHoursLabel(totals.nightHours) },
    { label: "Unclassified Hours", value: formatHoursLabel(totals.unverifiedHours) },
    { label: "Total Miles", value: `${totals.totalMiles.toFixed(2)} mi` },
  ]

  return (
    <main className="min-h-dvh bg-white px-4 py-6 text-[#08194A] sm:px-6">
      <section className="mx-auto w-full max-w-4xl space-y-6">
        {status && <StatusBanner status={status} onDismiss={() => setStatus(null)} />}
        <div className="rounded-[28px] border border-[#08194A]/10 bg-[#08194A] px-5 py-6 text-white shadow-[0_14px_34px_rgba(10,30,94,0.18)] sm:px-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <img src="/NJDrive50_white.png" alt="NJDrive50 Badge" className="h-[96px] w-auto sm:h-[116px]" />
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#f9c80e]/85">Drive Export</p>
              <h1 className="mt-2 text-3xl font-extrabold leading-tight">Export Logs</h1>
              <p className="mt-2 text-sm text-white/75 sm:text-base">Download a CSV or PDF version of your saved supervised-drive history.</p>
            </div>
          </div>
        </div>

        <div className="rounded-[28px] border border-[#08194A]/10 bg-[#F7F9FC] p-4 shadow-sm sm:p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {summary.map((item) => (
              <div key={item.label} className="min-w-0 rounded-2xl border border-[#08194A]/10 bg-white p-3 shadow-sm sm:p-4">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#08194A]/60 sm:text-[11px]">{item.label}</p>
                <p className="mt-2 break-words text-xl font-black tabular-nums sm:text-2xl">{item.value}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#08194A]/70">
            Recorded active duration excludes setup time and pauses. Timestamp edits use the edited interval.
            Unclassified hours are active time without a day/night classification.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#08194A]/70">
            Preview and PDF values are rounded separately, so displayed rows may not sum exactly to the summary.
            CSV retains full numeric precision. Timestamps include their displayed time zone.
          </p>
        </div>

        <div className="rounded-[28px] border border-[#08194A]/10 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Preview</h2>
            <span className="rounded-full bg-[#08194A]/6 px-3 py-1 text-xs font-semibold text-[#08194A]/70">
              {hasDrives ? `${rows.length} entries` : "No entries"}
            </span>
          </div>
          {!hasDrives ? (
            <p className="rounded-2xl border border-dashed border-[#08194A]/15 bg-[#F7F9FC] px-4 py-5 text-sm text-[#08194A]/65">No drives to export yet.</p>
          ) : (
            <div className="max-h-[24rem] space-y-3 overflow-y-auto pr-1">
              {rows.map((row) => (
                <div key={row.id} className="rounded-2xl border border-[#08194A]/10 bg-[#F7F9FC] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-bold">{formatHoursLabel(row.totalHours)} active</p>
                      <p className="mt-1 text-xs text-[#08194A]/65">Start: {row.start}</p>
                      <p className="mt-1 text-xs text-[#08194A]/65">End: {row.end}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-[#08194A]/10 bg-white px-3 py-1 text-xs font-semibold text-[#08194A]/75">{row.lighting}</span>
                      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle(row.verification)}`}>{row.verification}</span>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-[#08194A]/75 sm:grid-cols-4">
                    <div className="rounded-xl bg-white px-3 py-2">Day: {formatHoursLabel(row.dayHours)}</div>
                    <div className="rounded-xl bg-white px-3 py-2">Night: {formatHoursLabel(row.nightHours)}</div>
                    <div className="rounded-xl bg-white px-3 py-2">Unclassified: {formatHoursValue(row.unverifiedHours)} hrs</div>
                    <div className="rounded-xl bg-white px-3 py-2">Miles: {row.miles.toFixed(2)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => void exportFile("pdf")} disabled={!hasDrives || isExporting}
            className="min-h-[52px] rounded-xl bg-[#08194A] px-6 py-3.5 font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60">
            {exportingKind === "pdf" ? "Generating PDF..." : "Export as PDF"}
          </button>
          <button type="button" onClick={() => void exportFile("csv")} disabled={!hasDrives || isExporting}
            className="min-h-[52px] rounded-xl bg-[#f9c80e] px-6 py-3.5 font-semibold text-[#08194A] transition disabled:cursor-not-allowed disabled:opacity-60">
            {exportingKind === "csv" ? "Generating CSV..." : "Export as CSV"}
          </button>
        </div>
        <button type="button" onClick={() => goBack()} disabled={isExporting}
          className="min-h-[52px] w-full rounded-xl border border-[#08194A]/20 bg-white py-3.5 font-semibold transition hover:bg-[#F7F9FC] disabled:opacity-60">
          Back to History
        </button>
      </section>
    </main>
  )
}
