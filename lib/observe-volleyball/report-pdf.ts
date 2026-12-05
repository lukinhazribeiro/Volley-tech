import type { jsPDF } from "jspdf"
import type { CellDef, RowInput } from "jspdf-autotable"
import type { ObserveMatch, ObserveRecord, Side } from "./data"
import type { TeamConfig } from "@/lib/video-scout/match"
import { destinationZones } from "./attack-directions"
import { athleteSheetGroups, athleteSheetLegend, buildAthleteSheet, chartColors, matchDuration, skillNames, type Outcome, type Report, type Row } from "./report"

export type ReportPdfInput = {
  match: ObserveMatch
  report: Report
  side: Side
  setNumber: string
  team: TeamConfig
  teamActions: ObserveRecord[]
  notes: string
}

type Rgb = [number, number, number]
type Point = [number, number]
type Cell = string | number
type FontStyle = "normal" | "bold" | "italic" | "bolditalic"
type Align = "left" | "center" | "right"

const PAGE_W = 297
const PAGE_H = 210
const MARGIN = 7
const GAP = 3
const BODY_X = MARGIN + 3
const BODY_W = PAGE_W - BODY_X * 2
const BOTTOM = PAGE_H - MARGIN
const HEADER_H = 18
const META_H = 8
const BODY_TOP = MARGIN + HEADER_H + META_H

const hex = (value: string): Rgb => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)]
const NAVY = hex("#0a2347")
const INK = hex("#0b1b33")
const ORANGE = hex("#ff6a13")
const LINE = hex("#cfd7e3")
const SOFT = hex("#f2f5fa")
const MUTED = hex("#51627d")
const WHITE: Rgb = [255, 255, 255]
const GREEN = hex("#22a06b")
const BLUE = hex("#1f7cf2")
const RED = hex("#dc2626")
const palette = chartColors.map(hex)

async function loadLogo() {
  try {
    const response = await fetch("/images/observe-volleyball-mark.jpg")
    const blob = await response.blob()
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
    const ratio = await new Promise<number>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image.naturalWidth / image.naturalHeight)
      image.onerror = () => reject(new Error("logo"))
      image.src = data
    })
    return { data, ratio }
  } catch {
    return null
  }
}

function slug(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase()
}

const percent = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "0%")

export async function buildReportPdf(input: ReportPdfInput) {
  const { match, report, side, setNumber, team, teamActions, notes } = input
  const [{ jsPDF: JsPdf }, { default: autoTable }, logo] = await Promise.all([import("jspdf"), import("jspdf-autotable"), loadLogo()])
  const doc: jsPDF = new JsPdf({ orientation: "landscape", unit: "mm", format: "a4" })
  const opp: Side = side === "A" ? "B" : "A"
  const teamName = side === "A" ? match.team_a_name : match.team_b_name
  const opponentName = side === "A" ? match.team_b_name : match.team_a_name
  const { serve, attack, opponentPoints, setting } = report

  const fillC = (c: Rgb) => doc.setFillColor(c[0], c[1], c[2])
  const drawC = (c: Rgb) => doc.setDrawColor(c[0], c[1], c[2])
  const put = (value: string, x: number, y: number, size: number, color: Rgb, style: FontStyle = "normal", align: Align = "left") => {
    doc.setFont("helvetica", style)
    doc.setFontSize(size)
    doc.setTextColor(color[0], color[1], color[2])
    doc.text(value, x, y, { align })
  }
  const poly = (points: Point[], style: "F" | "S" | "FD", closed = true) => {
    if (points.length < 2) return
    const deltas = points.slice(1).map((p, i) => [p[0] - points[i][0], p[1] - points[i][1]])
    doc.lines(deltas, points[0][0], points[0][1], [1, 1], style, closed)
  }
  const arc = (cx: number, cy: number, r: number, from: number, to: number, step = 3): Point[] => {
    const points: Point[] = []
    for (let a = from; a < to; a += step) points.push([cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)])
    points.push([cx + r * Math.cos((to * Math.PI) / 180), cy + r * Math.sin((to * Math.PI) / 180)])
    return points
  }
  const finalY = () => (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 0

  function table(o: { x: number; y: number; w: number; head: Cell[]; rows: Cell[][]; foot?: Cell[]; fs?: number; colW?: Record<number, number> }) {
    const columnStyles: Record<number, { halign?: "right"; fontStyle?: "bold"; cellWidth?: number }> = {}
    o.head.forEach((_, i) => { columnStyles[i] = { ...(i === 0 ? { fontStyle: "bold" as const } : { halign: "right" as const }), ...(o.colW?.[i] ? { cellWidth: o.colW[i] } : {}) } })
    autoTable(doc, {
      startY: o.y,
      margin: { left: o.x, right: PAGE_W - o.x - o.w, top: 0, bottom: 0 },
      tableWidth: o.w,
      theme: "grid",
      head: [o.head.map(String)],
      body: o.rows.map(row => row.map(String)),
      foot: o.foot ? [o.foot.map(String)] : undefined,
      showFoot: "lastPage",
      styles: { font: "helvetica", fontSize: o.fs ?? 5.2, cellPadding: { top: 0.4, bottom: 0.4, left: 1, right: 1 }, lineColor: LINE, lineWidth: 0.15, textColor: INK, fillColor: WHITE, valign: "middle", minCellHeight: 0 },
      headStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" },
      footStyles: { fillColor: NAVY, textColor: WHITE, fontStyle: "bold" },
      columnStyles,
    })
    return finalY()
  }

  const rowsTable = (rows: Row[], keyLabel: string, x: number, y: number, w: number, fs?: number) => {
    const total = rows.reduce((sum, r) => sum + r.count, 0)
    return table({ x, y, w, fs, head: [keyLabel, "Qtd.", "%"], rows: rows.map(r => [r.label, r.count, `${r.pct}%`]), foot: ["Total", total, total ? "100%" : "0%"], colW: { 1: 7, 2: 8 } })
  }

  function card(x: number, y: number, w: number, h: number, title: string, accent = false) {
    fillC(WHITE)
    drawC(accent ? ORANGE : LINE)
    doc.setLineWidth(0.4)
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "FD")
    fillC(ORANGE)
    doc.rect(x + 2.2, y + 2.4, 0.9, 3.2, "F")
    put(title.toUpperCase(), x + 4.4, y + 5, 6.6, NAVY, "bolditalic")
    return y + 8
  }

  function gauge(cx: number, cy: number, r: number, pct: number, label: string, detail: string) {
    doc.setLineWidth(1.7)
    drawC(NAVY)
    doc.circle(cx, cy, r, "S")
    if (pct > 0) {
      drawC(ORANGE)
      doc.setLineJoin("round")
      poly(arc(cx, cy, r, -90, -90 + Math.min(100, pct) * 3.6), "S", false)
    }
    put(`${pct}%`, cx, cy + 1.4, 7.5, NAVY, "bold", "center")
    doc.setFont("helvetica", "bold")
    doc.setFontSize(5.1)
    const lines: string[] = doc.splitTextToSize(label, 17.5)
    lines.forEach((line, i) => put(line, cx, cy + r + 3.4 + i * 2.2, 5.1, NAVY, "bold", "center"))
    put(detail, cx, cy + r + 3.6 + lines.length * 2.2, 4.6, MUTED, "normal", "center")
  }

  function donut(cx: number, cy: number, r: number, segments: Array<{ value: number; color: Rgb }>, caption: string, total: number) {
    const sum = segments.reduce((acc, s) => acc + s.value, 0)
    if (!sum) {
      fillC(hex("#dfe5ee"))
      doc.circle(cx, cy, r, "F")
    } else {
      let from = -90
      for (const segment of segments) {
        if (segment.value <= 0) continue
        const to = from + (segment.value / sum) * 360
        fillC(segment.color)
        poly([[cx, cy], ...arc(cx, cy, r, from, to, 4)], "F")
        from = to
      }
    }
    fillC(WHITE)
    doc.circle(cx, cy, r * 0.66, "F")
    put(caption, cx, cy - 1, 4.8, NAVY, "bold", "center")
    put(String(total), cx, cy + 3.6, 10, NAVY, "bold", "center")
  }

  function settingCourt(x: number, y: number) {
    const cw = 11
    const ch = 10.5
    fillC(hex("#e8f0fb"))
    drawC(NAVY)
    doc.setLineWidth(0.45)
    doc.rect(x, y, cw * 3, ch * 2, "FD")
    doc.setLineWidth(0.3)
    doc.setLineDashPattern([0.9, 0.7], 0)
    doc.line(x, y + ch, x + cw * 3, y + ch)
    doc.setLineDashPattern([], 0)
    const zones: Array<[number, string | undefined]> = [[4, "P"], [3, "M"], [2, "O"], [5, undefined], [6, "F"], [1, "S"]]
    zones.forEach(([zone, key], i) => {
      const cx = x + (i % 3) * cw + cw / 2
      const cy = y + Math.floor(i / 3) * ch + ch / 2
      put(String(zone), cx, cy + (key ? -0.9 : 1.6), 9, hex("#5b6f8f"), "bold", "center")
      if (!key) return
      fillC(NAVY)
      doc.roundedRect(cx - 4.4, cy + 0.9, 8.8, 3.3, 1.2, 1.2, "F")
      put(key, cx - 3.6, cy + 3.2, 4.4, hex("#ffb27a"), "bold")
      put(percent(setting.byKey[key], setting.total), cx - 1.4, cy + 3.2, 4.4, WHITE, "bold")
    })
    fillC(WHITE)
    doc.rect(x + cw * 1.5 - 4, y - 1.5, 8, 3, "F")
    put("REDE", x + cw * 1.5, y + 0.6, 4.4, NAVY, "bold", "center")
  }

  function heat(x: number, y: number, w: number, cellH: number, zones: Record<number, number>, total: number) {
    const max = Math.max(1, ...Object.values(zones))
    const cw = (w - 2) / 3
    destinationZones.forEach((zone, i) => {
      const count = zones[zone] ?? 0
      const alpha = count ? 0.14 + (count / max) * 0.7 : 0.05
      const cx = x + (i % 3) * (cw + 1)
      const cy = y + Math.floor(i / 3) * (cellH + 1)
      fillC([255, Math.round(255 - (255 - 106) * alpha), Math.round(255 - (255 - 19) * alpha)])
      doc.roundedRect(cx, cy, cw, cellH, 0.6, 0.6, "F")
      put(String(zone), cx + cw / 2, cy + cellH / 2 + 0.2, 8, INK, "bold", "center")
      put(percent(count, total), cx + cw / 2, cy + cellH / 2 + 3, 4.8, INK, "bold", "center")
    })
  }

  function outcomeBox(x: number, y: number, w: number, h: number, outcome: Outcome, labels: [string, string, string]) {
    const items = ([[labels[0], outcome.ponto, GREEN], [labels[1], outcome.certo, BLUE], [labels[2], outcome.erro, RED]] as Array<[string, number, Rgb]>).filter(([label]) => label)
  const rowH = 4.2
  items.forEach(([label, n, color], i) => {
  const ry = y + i * (rowH + 0.8)
      fillC(SOFT)
      doc.rect(x, ry, w, rowH, "F")
      fillC(color)
      doc.rect(x, ry, 0.9, rowH, "F")
      put(label, x + 2.4, ry + 3.2, 5.4, INK)
      put(String(n), x + w - 10, ry + 3.2, 5.6, INK, "bold", "right")
      put(percent(n, outcome.total), x + w - 1.2, ry + 3.2, 5, MUTED, "normal", "right")
    })
  const boxY = y + items.length * (rowH + 0.8)
  const boxH = Math.max(8, y + h - boxY)
    fillC(NAVY)
    doc.roundedRect(x, boxY, w, boxH, 1, 1, "F")
  const compact = boxH < 11
  put("Eficiência", x + w / 2, compact ? boxY + 3 : boxY + boxH / 2 - 0.4, 5.2, WHITE, "normal", "center")
  put(`${outcome.efficiency}%`, x + w / 2, compact ? boxY + boxH - 1.8 : boxY + boxH / 2 + 4.2, compact ? 8.5 : 10, WHITE, "bold", "center")
  }

  function evolution(x: number, y: number, w: number, h: number) {
    const points = report.evolution
    if (!points.length) { put("Nenhum set com registros.", x, y + 6, 5.4, MUTED); return }
    put("Aproveitamento da equipe (ações sem erro)", x, y + 2.2, 5, MUTED)
    const left = x + 7
    const right = x + w - 1.5
    const top = y + 5
    const bottom = y + h - 8
    const px = (i: number) => (points.length === 1 ? (left + right) / 2 : left + (i * (right - left)) / (points.length - 1))
    const py = (v: number) => top + ((100 - v) / 100) * (bottom - top)
    doc.setLineWidth(0.15)
    drawC(hex("#e1e7f0"))
    for (const v of [0, 20, 40, 60, 80, 100]) {
      doc.line(left, py(v), right, py(v))
      put(`${v}%`, left - 1.2, py(v) + 0.9, 3.8, MUTED, "normal", "right")
    }
    doc.setLineWidth(0.6)
    if (points.length > 1) {
      drawC(ORANGE)
      poly(points.map((p, i): Point => [px(i), py(p.opponent)]), "S", false)
      drawC(NAVY)
      poly(points.map((p, i): Point => [px(i), py(p.team)]), "S", false)
    }
    points.forEach((p, i) => {
      doc.setLineWidth(0.5)
      fillC(WHITE)
      drawC(ORANGE)
      doc.circle(px(i), py(p.opponent), 0.95, "FD")
      drawC(NAVY)
      doc.circle(px(i), py(p.team), 0.95, "FD")
      put(`Set ${p.set}`, px(i), bottom + 3.4, 4.4, MUTED, "normal", "center")
    })
    const legendY = y + h - 1
    fillC(NAVY)
    doc.rect(x, legendY - 1, 4, 0.8, "F")
    put(teamName, x + 5, legendY, 5, INK, "bold")
    const next = x + 5 + doc.getTextWidth(teamName) + 4
    fillC(ORANGE)
    doc.rect(next, legendY - 1, 4, 0.8, "F")
    put(opponentName, next + 5, legendY, 5, INK, "bold")
  }

  function band(x: number, y: number, w: number, h: number, title: string, minis: Array<{ title: string; render: (mx: number, my: number, mw: number, mh: number) => void }>) {
    fillC(WHITE)
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "F")
    fillC(ORANGE)
    doc.roundedRect(x, y, w, 6.5, 1.5, 1.5, "F")
    doc.rect(x, y + 3, w, 3.5, "F")
    put(title.toUpperCase(), x + 3, y + 4.5, 6.6, WHITE, "bolditalic")
    drawC(ORANGE)
    doc.setLineWidth(0.4)
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "S")
    const ratios = [1, 0.9, 1.4, 1.1]
    const unit = (w - 4 - 2 * (ratios.length - 1)) / ratios.reduce((a, b) => a + b, 0)
    const miniY = y + 8.5
    const miniH = h - 8.5 - 2
    let mx = x + 2
    minis.forEach((mini, i) => {
      const mw = unit * ratios[i]
      fillC(WHITE)
      drawC(LINE)
      doc.setLineWidth(0.2)
      doc.roundedRect(mx, miniY, mw, miniH, 1, 1, "FD")
      put(mini.title, mx + mw / 2, miniY + 3.2, 5.6, NAVY, "bold", "center")
      mini.render(mx + 1.5, miniY + 5, mw - 3, miniH - 6)
      mx += mw + 2
    })
  }

  function newPage() {
    doc.addPage()
    fillC(SOFT)
    doc.rect(MARGIN, MARGIN, PAGE_W - MARGIN * 2, PAGE_H - MARGIN * 2, "F")
    return MARGIN + 3
  }

  // Cabeçalho
  fillC(NAVY)
  doc.rect(MARGIN, MARGIN, PAGE_W - MARGIN * 2, HEADER_H, "F")
  fillC(ORANGE)
  poly([[181, MARGIN], [182.5, MARGIN], [178.2, MARGIN + HEADER_H], [176.7, MARGIN + HEADER_H]], "F")
  put("VOLLEY", 12, 19.6, 17, WHITE, "bolditalic")
  const volleyW = doc.getTextWidth("VOLLEY")
  put("TECH", 12 + volleyW, 19.6, 17, ORANGE, "bolditalic")
  const dividerX = 12 + volleyW + doc.getTextWidth("TECH") + 4
  poly([[dividerX + 1.6, 10.5], [dividerX + 2.4, 10.5], [dividerX + 0.8, 21.5], [dividerX, 21.5]], "F")
  if (logo) {
    const logoH = 14.5
    doc.addImage(logo.data, "JPEG", dividerX + 5, MARGIN + (HEADER_H - logoH) / 2, logoH * logo.ratio, logoH)
  }
  put("RELATÓRIO ESTATÍSTICO", PAGE_W - MARGIN - 5, 14.6, 12, WHITE, "bolditalic", "right")
  put("ANÁLISE DO JOGO", PAGE_W - MARGIN - 5, 20.8, 12, WHITE, "bolditalic", "right")

  // Linha de informações
  fillC(WHITE)
  doc.rect(MARGIN, MARGIN + HEADER_H, PAGE_W - MARGIN * 2, META_H, "F")
  drawC(LINE)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, BODY_TOP, PAGE_W - MARGIN, BODY_TOP)
  const meta = [
    `Jogo: ${new Date(match.created_at).toLocaleDateString("pt-BR")}`,
    `Equipe: ${teamName}`,
    `Adversário: ${opponentName}`,
    setNumber === "all" ? `Sets: ${report.sets.length}` : `Set ${setNumber}`,
    `Placar: ${report.score[side]} × ${report.score[opp]}`,
    `Duração: ${matchDuration(match)}`,
  ]
  doc.setFont("helvetica", "bold")
  doc.setFontSize(6.8)
  const widths = meta.map(item => doc.getTextWidth(item))
  const free = PAGE_W - MARGIN * 2 - 10 - widths.reduce((a, b) => a + b, 0)
  let metaX = MARGIN + 5
  meta.forEach((item, i) => {
    put(item, metaX, MARGIN + HEADER_H + 5, 6.8, INK, "bold")
    metaX += widths[i] + free / (meta.length - 1)
  })

  fillC(SOFT)
  doc.rect(MARGIN, BODY_TOP, PAGE_W - MARGIN * 2, BOTTOM - BODY_TOP, "F")

  // Linha superior
  const TOP_H = 37
  const topY = BODY_TOP + 3
  const unit = (BODY_W - GAP * 2) / 3.5
  const w1 = unit
  const w2 = unit * 1.25
  const x2 = BODY_X + w1 + GAP
  const x3 = x2 + w2 + GAP

  let cy = card(BODY_X, topY, w1, TOP_H, "Resumo geral da equipe")
  const gaugeCol = (w1 - 4) / 4
  report.gauges.forEach((g, i) => gauge(BODY_X + 2 + gaugeCol * i + gaugeCol / 2, cy + 7, 6.2, g.pct, g.label, g.detail))

  cy = card(x2, topY, w2, TOP_H, "Pontuação do adversário", true)
  donut(x2 + 14, cy + 13, 11, opponentPoints.rows.map((r, i) => ({ value: Math.max(0, r.count), color: palette[i] })), "pontos", opponentPoints.total)
  table({ x: x2 + 28, y: cy + 1, w: w2 - 31, head: ["Origem dos pontos", "Qtd.", "%"], rows: opponentPoints.rows.map(r => [r.label, r.count, `${r.pct}%`]), foot: ["Total de pontos do adversário", opponentPoints.total, opponentPoints.total ? "100%" : "0%"], colW: { 1: 8, 2: 9 } })

  cy = card(x3, topY, w2, TOP_H, "Distribuição do levantamento")
  settingCourt(x3 + 3, cy + 3)
  const settingEnd = rowsTable(setting.rows, "Tipo", x3 + 39, cy + 1, w2 - 42)
  put(`Erros de levantamento: ${setting.errors}`, x3 + 39, settingEnd + 3.4, 5.2, MUTED)

  // Linha central
  const heightFor = (block: typeof serve) => Math.max(40, 8.5 + 5 + (Math.max(block.types.length, block.origins.length) + 2) * 2.8 + 2.5)
  const serveH = heightFor(serve)
  const attackH = heightFor(attack)
  const midH = Math.max(78, serveH + attackH + GAP)
  const midY = topY + TOP_H + GAP
  const wl = ((BODY_W - GAP) * 0.85) / 3
  const wr = BODY_W - GAP - wl
  const xr = BODY_X + wl + GAP

  cy = card(BODY_X, midY, wl, midH, "Desempenho por fundamento")
  const fundRows = report.fundamentals.reduce((sum, f) => sum + f.rows.length, 0) + 1
  const fundFs = Math.max(4.2, Math.min(6.2, ((midH - 10) / fundRows - 1) / (0.3528 * 1.15)))
  const fundBody: RowInput[] = []
  for (const f of report.fundamentals) {
    f.rows.forEach((row, i) => {
      const cells: CellDef[] = []
      if (i === 0) cells.push({ content: skillNames[f.skill].toUpperCase(), rowSpan: f.rows.length, styles: { fillColor: SOFT, textColor: NAVY, fontStyle: "bold", valign: "middle" } })
      cells.push({ content: row.label }, { content: String(row.count), styles: { halign: "right" } }, { content: `${row.pct}%`, styles: { halign: "right" } })
      if (i === 0) cells.push({ content: String(f.total), rowSpan: f.rows.length, styles: { halign: "center", fontStyle: "bold", fontSize: 8, textColor: NAVY, valign: "middle" } })
      fundBody.push(cells)
    })
  }
  autoTable(doc, {
    startY: cy,
    margin: { left: BODY_X + 2, right: PAGE_W - BODY_X - 2 - (wl - 4), top: 0, bottom: 0 },
    tableWidth: wl - 4,
    theme: "grid",
    head: [["Fundamento", "Resultado", { content: "Qtd.", styles: { halign: "right" } }, { content: "%", styles: { halign: "right" } }, { content: "Total", styles: { halign: "right" } }]],
    body: fundBody,
    styles: { font: "helvetica", fontSize: fundFs, cellPadding: { top: 0.4, bottom: 0.4, left: 1, right: 1 }, lineColor: LINE, lineWidth: 0.15, textColor: INK, fillColor: WHITE, valign: "middle", minCellHeight: 0 },
    headStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 22 }, 2: { cellWidth: 8 }, 3: { cellWidth: 9 } },
  })

  band(xr, midY, wr, serveH, "Análise do saque — origem e destino", [
    { title: "Tipo de saque", render: (x, y, w) => { rowsTable(serve.types, "Tipo", x, y, w, 5) } },
    { title: "Origem (fundo)", render: (x, y, w) => { rowsTable(serve.origins, "Origem", x, y, w, 5) } },
    { title: "Destino do saque (9 zonas)", render: (x, y, w, h) => heat(x, y, w, Math.min(9, (h - 2) / 3), serve.zones, serve.zoneTotal) },
    { title: "Resultado do saque", render: (x, y, w, h) => outcomeBox(x, y, w, h, serve.outcome, ["Pontos", "Certos", "Erros"]) },
  ])
  band(xr, midY + serveH + GAP, wr, attackH, "Análise do ataque — origem, destino e tipo", [
    { title: "Tipos de ataque (inferido)", render: (x, y, w) => { rowsTable(attack.types, "Tipo", x, y, w, 5) } },
    { title: "Origem do ataque", render: (x, y, w) => { rowsTable(attack.origins, "Origem", x, y, w, 5) } },
    { title: "Destino do ataque (9 zonas)", render: (x, y, w, h) => heat(x, y, w, Math.min(9, (h - 2) / 3), attack.zones, attack.zoneTotal) },
    { title: "Resultado do ataque", render: (x, y, w, h) => outcomeBox(x, y, w, h, attack.outcome, ["Ponto", "Certo", "Erro"]) },
  ])

  // Linha inferior
  const BOTTOM_H = 36
  let bottomY = midY + midH + GAP
  if (bottomY + BOTTOM_H > BOTTOM) bottomY = newPage()
  const colW = (BODY_W - GAP * 3) / 4
  const colX = (i: number) => BODY_X + i * (colW + GAP)

  cy = card(colX(0), bottomY, colW, BOTTOM_H, "Evolução por set")
  evolution(colX(0) + 3, cy, colW - 6, BOTTOM_H - 9)

  cy = card(colX(1), bottomY, colW, BOTTOM_H, "Erros da minha equipe")
  donut(colX(1) + 13, cy + 14, 10, report.errors.rows.map((r, i) => ({ value: r.count, color: palette[i % palette.length] })), "erros", report.errors.total)
  table({ x: colX(1) + 25, y: cy + 1, w: colW - 28, fs: 4.9, head: ["Fundamento", "Qtd.", "%"], rows: report.errors.rows.map(r => [r.label, r.count, `${r.pct}%`]), foot: ["Total de erros", report.errors.total, report.errors.total ? "100%" : "0%"], colW: { 1: 6.5, 2: 7.5 } })

  cy = card(colX(2), bottomY, colW, BOTTOM_H, "Pontos da minha equipe")
  donut(colX(2) + 13, cy + 14, 10, report.points.rows.map((r, i) => ({ value: Math.max(0, r.count), color: palette[i % palette.length] })), "pontos", report.points.total)
  table({ x: colX(2) + 25, y: cy + 1, w: colW - 28, fs: 4.9, head: ["Origem", "Qtd.", "%"], rows: report.points.rows.map(r => [r.label, r.count, `${r.pct}%`]), foot: ["Total de pontos", report.points.total, report.points.total ? "100%" : "0%"], colW: { 1: 6.5, 2: 7.5 } })

  cy = card(colX(3), bottomY, colW, BOTTOM_H, "Pontos por set")
  if (report.setScores.length) table({ x: colX(3) + 2, y: cy, w: colW - 4, fs: 5.2, head: ["Set", teamName, opponentName], rows: report.setScores.map(s => [s.set, s.team, s.opponent]) })
  else put("Nenhum set com registros.", colX(3) + 3, cy + 4, 5.4, MUTED)

  // Defesa e rally (K1, K2, K3)
  let y = bottomY + BOTTOM_H + GAP
  const { defense, rally } = report
  const defenseH = Math.max(40, 8.5 + 5 + (Math.max(defense.types.length, defense.origins.length) + 2) * 2.8 + 2.5)
  if (y + defenseH > BOTTOM) y = newPage()
  band(BODY_X, y, BODY_W, defenseH, "Análise da defesa — origem e destino", [
    { title: "Contexto da defesa", render: (x, yy, w) => { rowsTable(defense.types, "Contexto", x, yy, w, 5) } },
    { title: "Origem (posição do defensor)", render: (x, yy, w) => { rowsTable(defense.origins, "Origem", x, yy, w, 5) } },
    { title: "Destino da defesa (9 zonas)", render: (x, yy, w, h) => heat(x, yy, w, Math.min(9, (h - 2) / 3), defense.zones, defense.zoneTotal) },
    { title: "Resultado da defesa", render: (x, yy, w, h) => {
      outcomeBox(x, yy, w, h - 5, defense.outcome, ["Certas", "", "Com erro"])
      const note: string[] = doc.splitTextToSize(`Ataques certos do adversário defendidos: ${defense.vsAttack.total} (${defense.vsAttack.certa} com defesa certa, ${defense.vsAttack.errada} com defesa errada)`, w)
      note.slice(0, 2).forEach((line, i) => put(line, x, yy + h - 3.6 + i * 2, 4.4, MUTED))
    } },
  ])
  y += defenseH + GAP

  const rallyH = 46
  if (y + rallyH > BOTTOM) y = newPage()
  band(BODY_X, y, BODY_W, rallyH, "Transição e rally — K1, K2 e K3", [
    { title: "Tipos de rally", render: (x, yy, w) => { table({ x, y: yy, w, fs: 5, head: ["Tipo", "Qtd.", "%"], rows: rally.rows.map(r => [r.short, r.count, `${r.pct}%`]), foot: ["Total", rally.total, rally.total ? "100%" : "0%"], colW: { 1: 8, 2: 9 } }) } },
    { title: "Side-out e break point", render: (x, yy, w) => {
      table({ x, y: yy, w, fs: 5, head: ["Situação", "Ganhos", "%"], rows: [
        ["Side-out (recebendo)", `${rally.sideOut.won}/${rally.sideOut.total}`, `${rally.sideOut.efficiency}%`],
        ["Break point (sacando)", `${rally.breakPoint.won}/${rally.breakPoint.total}`, `${rally.breakPoint.efficiency}%`],
        ...rally.passRows.map(r => [`Com ${r.label.toLowerCase()}`, `${r.won}/${r.rallies}`, `${r.efficiency}%`]),
      ], colW: { 1: 11, 2: 9 } })
    } },
    { title: "Eficiência por tipo de rally", render: (x, yy, w) => {
      const end = table({ x, y: yy, w, fs: 5, head: ["Tipo", "Qtd.", "Ganhos", "Perdas", "Efic."], rows: rally.rows.map(r => [r.label, r.count, r.won, r.lost, `${r.efficiency}%`]), foot: ["Total", rally.total, rally.won, rally.lost, `${rally.efficiency}%`], colW: { 1: 8, 2: 11, 3: 11, 4: 10 } })
      const note: string[] = doc.splitTextToSize("K1: side-out direto, sem defesa. K2: quem sacou defende e contra-ataca. K3: o rally continua depois do contra-ataque.", w)
      note.forEach((line, i) => put(line, x, end + 3 + i * 2, 4.4, MUTED))
    } },
    { title: "Resultado dos rallies", render: (x, yy, w, h) => {
      outcomeBox(x, yy, w, h - 4, { ponto: rally.won, certo: 0, erro: rally.lost, total: rally.total, efficiency: rally.efficiency }, ["Ganhos", "", "Perdidos"])
      put(`Maior rally: ${rally.longest} defesa${rally.longest === 1 ? "" : "s"}`, x, yy + h - 1.2, 4.6, MUTED)
    } },
  ])
  y += rallyH + GAP

  // Observações e planilha dos atletas
  const noteLines: string[] = (() => {
    doc.setFont("helvetica", "italic")
    doc.setFontSize(7)
    return notes.trim() ? doc.splitTextToSize(notes.trim(), BODY_W - 10).slice(0, 38) : []
  })()
  const noteBoxH = Math.max(14, noteLines.length * 3.3 + 3)
  const notesH = 8 + noteBoxH + 2
  if (y + notesH + 30 > BOTTOM) y = newPage()
  cy = card(BODY_X, y, BODY_W, notesH, "Observações técnicas")
  fillC(WHITE)
  drawC(LINE)
  doc.setLineWidth(0.25)
  doc.roundedRect(BODY_X + 3, cy, BODY_W - 6, noteBoxH, 1, 1, "FD")
  if (noteLines.length) noteLines.forEach((line, i) => put(line, BODY_X + 5, cy + 4.2 + i * 3.3, 7, INK, "italic"))
  else put("Inserir aqui as principais observações sobre o desempenho da equipe, padrões de saque, ataque, defesa e orientações para os próximos treinos.", BODY_X + 5, cy + 4.6, 7, hex("#8aa0c0"), "italic")
  y += notesH + GAP

  const sheet = buildAthleteSheet(team, teamActions)
  const sheetTop = y
  fillC(WHITE)
  doc.rect(BODY_X, sheetTop, BODY_W, 9, "F")
  fillC(ORANGE)
  doc.rect(BODY_X + 2.2, sheetTop + 2.4, 0.9, 3.2, "F")
  put(`PLANILHA DOS ATLETAS — ${teamName}`.toUpperCase(), BODY_X + 4.4, sheetTop + 5, 6.6, NAVY, "bolditalic")
  const groupHead: CellDef[] = [{ content: "Atleta", rowSpan: 2, styles: { halign: "left", valign: "middle" } }, ...athleteSheetGroups.map((g): CellDef => ({ content: g.label, colSpan: g.columns.length, styles: { halign: "center", fillColor: NAVY, textColor: WHITE } }))]
  const columnHead: CellDef[] = athleteSheetGroups.flatMap(g => g.columns.map((c): CellDef => ({ content: c, styles: { halign: "right" } })))
  const lastColumn = sheet.totals.length + 1
  autoTable(doc, {
    startY: sheetTop + 9,
    margin: { left: BODY_X + 2, right: PAGE_W - BODY_X - 2 - (BODY_W - 4), top: MARGIN + 3, bottom: MARGIN + 3 },
    tableWidth: BODY_W - 4,
    theme: "grid",
    head: [groupHead, columnHead],
    body: sheet.rows.map(row => [row.name, ...row.values.map(String), row.tgp]),
    foot: [["Equipe", ...sheet.totals.map(String), sheet.totalTgp]],
    showFoot: "lastPage",
    styles: { font: "helvetica", fontSize: 6.2, cellPadding: { top: 0.7, bottom: 0.7, left: 1, right: 1 }, lineColor: LINE, lineWidth: 0.15, textColor: INK, fillColor: WHITE, valign: "middle", minCellHeight: 0 },
    headStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" },
    footStyles: { fillColor: NAVY, textColor: WHITE, fontStyle: "bold" },
    columnStyles: Object.fromEntries(Array.from({ length: lastColumn }, (_, i) => [i, i === 0 ? { cellWidth: 40, fontStyle: "bold" as const } : { halign: "right" as const }])),
    didParseCell: data => {
      if (data.section === "body" && data.column.index === lastColumn) data.cell.styles.fontStyle = "bold"
    },
  })
  doc.setFont("helvetica", "normal")
  doc.setFontSize(5.6)
  const legend: string[] = doc.splitTextToSize(athleteSheetLegend, BODY_W - 6)
  legend.forEach((line, i) => put(line, BODY_X + 3, finalY() + 3.6 + i * 2.4, 5.6, MUTED))

  return doc
}

function fileName(input: ReportPdfInput) {
  const { match, side } = input
  const team = side === "A" ? match.team_a_name : match.team_b_name
  const opponent = side === "A" ? match.team_b_name : match.team_a_name
  return `relatorio-observe-${slug(team)}-x-${slug(opponent)}-${match.created_at.slice(0, 10)}.pdf`
}

export async function downloadReportPdf(input: ReportPdfInput) {
  const doc = await buildReportPdf(input)
  doc.save(fileName(input))
}

export async function printReportPdf(input: ReportPdfInput) {
  // A janela é aberta antes do await para não ser bloqueada pelo navegador.
  const popup = window.open("", "_blank")
  try {
    const doc = await buildReportPdf(input)
    doc.autoPrint()
    const url = URL.createObjectURL(doc.output("blob"))
    if (popup) { popup.location.href = url; return }
    const frame = document.createElement("iframe")
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"
    frame.src = url
    frame.onload = () => {
      try { frame.contentWindow?.focus(); frame.contentWindow?.print() } catch { window.open(url, "_blank") }
    }
    document.body.appendChild(frame)
    setTimeout(() => { frame.remove(); URL.revokeObjectURL(url) }, 120000)
  } catch (error) {
    popup?.close()
    throw error
  }
}
