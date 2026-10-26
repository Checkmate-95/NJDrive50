import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import regularFontUrl from "../assets/export/DejaVuSans.ttf?url"
import boldFontUrl from "../assets/export/DejaVuSans-Bold.ttf?url"
import { formatExportDate, formatHoursValue } from "./driveExport"
import type { DriveExportRow, DriveExportTotals } from "./driveExport"

const FONT = "NJDrive50Export"
let fontPromise: Promise<[string, string]> | null = null

async function loadFont(url: string): Promise<string> {
  const controller = new AbortController()
  const timeout = globalThis.setTimeout(() => controller.abort(), 15_000)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new Error("The bundled export font could not be loaded.")
    const bytes = new Uint8Array(await response.arrayBuffer())
    let binary = ""
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
    }
    return btoa(binary)
  } finally {
    globalThis.clearTimeout(timeout)
  }
}

function loadFonts(): Promise<[string, string]> {
  if (!fontPromise) {
    fontPromise = Promise.all([loadFont(regularFontUrl), loadFont(boldFontUrl)]).catch((error) => {
      fontPromise = null
      throw error
    })
  }
  return fontPromise
}

/** Fonts ship with the app; no third-party font server is contacted. */
export async function createDriveExportPdf(
  rows: readonly DriveExportRow[],
  totals: DriveExportTotals,
  generatedAt: Date
): Promise<jsPDF> {
  const [regular, bold] = await loadFonts()
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", putOnlyUsedFonts: true })
  doc.addFileToVFS("DejaVuSans.ttf", regular)
  doc.addFont("DejaVuSans.ttf", FONT, "normal")
  doc.addFileToVFS("DejaVuSans-Bold.ttf", bold)
  doc.addFont("DejaVuSans-Bold.ttf", FONT, "bold")
  doc.setFont(FONT, "bold")
  doc.setTextColor(8, 25, 74)
  doc.setFontSize(17)
  doc.text("NJDrive50 Drive Log", 14, 17)
  doc.setFont(FONT, "normal")
  doc.setFontSize(9)
  doc.text("Supervised driving history", 14, 24)
  doc.text(`Generated: ${formatExportDate(generatedAt)}`, 14, 30)
  doc.setFontSize(8)
  doc.text("Recorded active duration excludes setup time and pauses. Timestamp edits use the edited interval.", 14, 36)

  const summary = [
    ["Saved drives", String(rows.length)],
    ["Active hours", formatHoursValue(totals.totalHours)],
    ["Day hours", formatHoursValue(totals.dayHours)],
    ["Night hours", formatHoursValue(totals.nightHours)],
    ["Unclassified hours", formatHoursValue(totals.unverifiedHours)],
    ["Miles", totals.totalMiles.toFixed(2)],
  ]
  const summaryWidth = 269 / summary.length
  summary.forEach(([label, value], index) => {
    const x = 14 + index * summaryWidth
    doc.setFillColor(244, 247, 251)
    doc.roundedRect(x, 41, summaryWidth - 2, 15, 1.5, 1.5, "F")
    doc.setFontSize(7)
    doc.setFont(FONT, "normal")
    doc.text(label, x + 3, 46)
    doc.setFontSize(10)
    doc.setFont(FONT, "bold")
    doc.text(value, x + 3, 52)
  })
  doc.setFont(FONT, "normal")
  doc.setFontSize(7)
  doc.text("PDF values are rounded separately; displayed rows may not sum exactly to the summary. CSV keeps full numeric precision.", 14, 62)
  doc.text("Verification describes the app's recorded classification. Needs review flags require checking the entry.", 14, 67)

  autoTable(doc, {
    startY: 72,
    head: [["Start Time", "End Time", "Active\nHours", "Day\nHours", "Night\nHours", "Unclassified\nHours", "Verification\nStatus", "Miles", "Lighting"]],
    body: rows.map((row) => [
      row.start, row.end, formatHoursValue(row.totalHours),
      formatHoursValue(row.dayHours), formatHoursValue(row.nightHours),
      formatHoursValue(row.unverifiedHours), row.verification,
      row.miles.toFixed(2), row.lighting,
    ]),
    styles: { font: FONT, fontStyle: "normal", fontSize: 7.3, cellPadding: 2, overflow: "linebreak", valign: "middle" },
    headStyles: { font: FONT, fontStyle: "bold", fillColor: [8, 25, 74], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [247, 249, 252] },
    columnStyles: {
      0: { cellWidth: 44 }, 1: { cellWidth: 44 },
      2: { cellWidth: 25, halign: "right" }, 3: { cellWidth: 22, halign: "right" },
      4: { cellWidth: 22, halign: "right" }, 5: { cellWidth: 28, halign: "right" },
      6: { cellWidth: 34 }, 7: { cellWidth: 20, halign: "right" }, 8: { cellWidth: 30 },
    },
    margin: { top: 20, bottom: 18, left: 14, right: 14 },
    showHead: "everyPage",
    rowPageBreak: "avoid",
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont(FONT, "normal")
    doc.setFontSize(7)
    doc.setTextColor(85, 95, 115)
    const height = doc.internal.pageSize.getHeight()
    if (page > 1) doc.text("NJDrive50 Drive Log - continued", 14, 12)
    doc.text("Active hours exclude pauses. PDF numbers are rounded for display.", 14, height - 9)
    doc.text(`Page ${page} of ${pages}`, doc.internal.pageSize.getWidth() - 14, height - 9, { align: "right" })
  }
  return doc
}
