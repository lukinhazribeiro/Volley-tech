import type { jsPDF } from "jspdf"
import type { ObserveMatch, ObserveRecord, Side } from "./data"
import { destinationZones } from "./attack-directions"
import { buildReport, matchDuration, pointEvents, type PlayerSkill, type Report, type Row, type SkillBlock } from "./report"

type Rgb = [number, number, number]
type Align = "left" | "center" | "right"

const PAGE_W = 297
const PAGE_H = 210
const M = 6

const hex = (value: string): Rgb => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)]
const BG: Rgb = [255, 255, 255]
const PANEL: Rgb = [255, 255, 255]
const PANEL_ALT = hex("#eef2f8")
const EDGE = hex("#c9d3e2")
const WHITE: Rgb = [255, 255, 255]
const MUTED = hex("#51627d")
const INK = hex("#0b1b33")
const NAVY = hex("#0a2a5e")
const BLUE = hex("#1f7cf2")
const ORANGE = hex("#ff7a1a")
const BLUE_TEXT = hex("#1857b8")
const ORANGE_TEXT = hex("#b84e05")
const SIDE_COLOR: Record<Side, Rgb> = { A: BLUE, B: ORANGE }

export const COMPARATIVE_PAGES = 3

type TextOptions = { size?: number; bold?: boolean; italic?: boolean; color?: Rgb; align?: Align; maxWidth?: number }

function text(doc: jsPDF, value: string, x: number, y: number, o: TextOptions = {}) {
  doc.setFont("helvetica", o.bold ? (o.italic ? "bolditalic" : "bold") : o.italic ? "italic" : "normal")
  doc.setFontSize(o.size ?? 7)
  doc.setTextColor(...(o.color ?? INK))
  doc.text(value, x, y, { align: o.align ?? "left", maxWidth: o.maxWidth })
}

function fit(doc: jsPDF, value: string, width: number, size: number, bold = false) {
  doc.setFont("helvetica", bold ? "bold" : "normal")
  doc.setFontSize(size)
  if (doc.getTextWidth(value) <= width) return value
  let cut = value
  while (cut.length > 1 && doc.getTextWidth(`${cut}…`) > width) cut = cut.slice(0, -1)
  return `${cut}…`
}

function box(doc: jsPDF, x: number, y: number, w: number, h: number, fill: Rgb, edge?: Rgb, radius = 2) {
  doc.setFillColor(...fill)
  if (edge) {
    doc.setDrawColor(...edge)
    doc.setLineWidth(0.3)
  }
  doc.roundedRect(x, y, w, h, radius, radius, edge ? "FD" : "F")
}

function panel(doc: jsPDF, x: number, y: number, w: number, h: number, title: string, accent: Rgb = NAVY) {
  box(doc, x, y, w, h, PANEL, EDGE)
  doc.setFillColor(...accent)
  doc.roundedRect(x, y, w, 7, 2, 2, "F")
  doc.rect(x, y + 3.5, w, 3.5, "F")
  text(doc, title.toUpperCase(), x + 3, y + 5, { size: 7.5, bold: true, italic: true, color: WHITE })
}

const mix = (from: Rgb, to: Rgb, t: number): Rgb => [0, 1, 2].map(i => Math.round(from[i] + (to[i] - from[i]) * Math.min(1, Math.max(0, t)))) as Rgb

type Col = { w: number; align?: Align }
type Head = { text: string; fill: Rgb }

function table(doc: jsPDF, x: number, y: number, cols: Col[], head: Head[], rows: string[][], o: { rowH?: number; size?: number; boldLast?: boolean } = {}) {
  const rowH = o.rowH ?? 6.5
  const size = o.size ?? 6.5
  let cx = x
  head.forEach((cell, i) => {
    doc.setFillColor(...cell.fill)
    doc.rect(cx, y, cols[i].w, rowH + 0.6, "F")
    text(doc, fit(doc, cell.text, cols[i].w - 2, size, true), cols[i].align === "left" || !cols[i].align ? cx + 1.5 : cx + cols[i].w / 2, y + rowH / 2 + 1.7, { size, bold: true, align: i === 0 ? "left" : "center", color: WHITE })
    cx += cols[i].w
  })
  let cy = y + rowH + 0.6
  rows.forEach((row, r) => {
    cx = x
    const last = o.boldLast && r === rows.length - 1
    doc.setFillColor(...(last ? EDGE : r % 2 ? PANEL_ALT : PANEL))
    doc.rect(x, cy, cols.reduce((sum, c) => sum + c.w, 0), rowH, "F")
    doc.setDrawColor(...EDGE)
    doc.setLineWidth(0.15)
    doc.line(x, cy + rowH, x + cols.reduce((sum, c) => sum + c.w, 0), cy + rowH)
    row.forEach((cell, i) => {
      const align = cols[i].align ?? (i === 0 ? "left" : "center")
      const tx = align === "left" ? cx + 1.5 : align === "right" ? cx + cols[i].w - 1.5 : cx + cols[i].w / 2
      text(doc, fit(doc, cell, cols[i].w - 2.5, size, last || i === 0), tx, cy + rowH / 2 + 1.7, { size, bold: last || i === 0, align, color: INK })
      cx += cols[i].w
    })
    cy += rowH
  })
  return cy
}

function donut(doc: jsPDF, cx: number, cy: number, r: number, ratio: number, color: Rgb) {
  doc.setFillColor(...PANEL_ALT)
  doc.circle(cx, cy, r, "F")
  const steps = Math.max(2, Math.round(ratio * 160))
  doc.setFillColor(...color)
  for (let i = 0; i < steps; i++) {
    const a0 = -Math.PI / 2 + (2 * Math.PI * ratio * i) / steps
    const a1 = -Math.PI / 2 + (2 * Math.PI * ratio * (i + 1)) / steps + 0.012
    doc.triangle(cx, cy, cx + r * Math.cos(a0), cy + r * Math.sin(a0), cx + r * Math.cos(a1), cy + r * Math.sin(a1), "F")
  }
  doc.setFillColor(...PANEL)
  doc.circle(cx, cy, r * 0.66, "F")
}

function heat(doc: jsPDF, x: number, y: number, w: number, h: number, block: SkillBlock, color: Rgb) {
  const max = Math.max(1, ...Object.values(block.zones))
  const cw = w / 3
  const ch = h / 3
  destinationZones.forEach((zone, i) => {
    const count = block.zones[zone] ?? 0
    const cx = x + (i % 3) * cw
    const cy = y + Math.floor(i / 3) * ch
    const intensity = 0.25 + (count / max) * 0.7
    doc.setFillColor(...(count ? mix(PANEL_ALT, color, intensity) : PANEL_ALT))
    doc.setDrawColor(...BG)
    doc.setLineWidth(0.4)
    doc.rect(cx, cy, cw, ch, "FD")
    text(doc, block.zoneTotal ? `${Math.round((count / block.zoneTotal) * 100)}%` : "0%", cx + cw / 2, cy + ch / 2 + 1.6, { size: 7.5, bold: true, align: "center", color: count && intensity > 0.5 ? WHITE : INK })
  })
}

const pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0)

function efficiency(report: Report, skill: PlayerSkill) {
  const block = report.fundamentals.find(f => f.skill === skill)
  const count = (key: string) => block?.rows.find(r => r.key === key)?.count ?? 0
  const total = block?.total ?? 0
  const errors = count("erro") + (skill === "passe" ? count("C") : 0)
  return { total, eff: pct(total - errors, total) }
}

function pageBackground(doc: jsPDF) {
  doc.setFillColor(...BG)
  doc.rect(0, 0, PAGE_W, PAGE_H, "F")
}

export function header(doc: jsPDF, subtitle: string) {
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, PAGE_W, 20, "F")
  doc.setFillColor(...ORANGE)
  doc.rect(0, 20, PAGE_W, 0.9, "F")
  text(doc, "Volley", M + 2, 13.5, { size: 19, bold: true, italic: true, color: WHITE })
  doc.setFont("helvetica", "bolditalic")
  doc.setFontSize(19)
  const volleyWidth = doc.getTextWidth("Volley")
  text(doc, "Tech", M + 2 + volleyWidth, 13.5, { size: 19, bold: true, italic: true, color: ORANGE })
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.4)
  doc.line(58, 4, 58, 16)
  doc.setFillColor(...ORANGE)
  doc.circle(68, 10, 5.2, "F")
  doc.setFillColor(...INK)
  doc.rect(65.2, 10.5, 1.6, 3, "F")
  doc.rect(67.2, 8, 1.6, 5.5, "F")
  doc.rect(69.2, 6, 1.6, 7.5, "F")
  text(doc, "OBSERVE", 76, 8.8, { size: 9, bold: true, italic: true, color: WHITE })
  text(doc, "VOLLEYBALL", 76, 14, { size: 9, bold: true, italic: true, color: WHITE })
  text(doc, "RELATÓRIO ESTATÍSTICO FINAL", PAGE_W - M, 9.5, { size: 15, bold: true, italic: true, align: "right", color: WHITE })
  text(doc, subtitle, PAGE_W - M, 15.8, { size: 10, bold: true, italic: true, align: "right", color: hex("#cfe0ff") })
}

type Context = {
  match: ObserveMatch
  names: Record<Side, string>
  reports: Record<Side, Report>
  records: ObserveRecord[]
  won: Record<Side, number>
}

function pageOne(doc: jsPDF, ctx: Context) {
  const { match, names, reports, won } = ctx
  const A = reports.A
  const B = reports.B
  pageBackground(doc)
  header(doc, "ANÁLISE COMPARATIVA DA PARTIDA")

  // Faixa de informações
  box(doc, M, 23, PAGE_W - M * 2, 7, PANEL_ALT, EDGE, 3)
  const info = [`Jogo: ${new Date(match.created_at).toLocaleDateString("pt-BR")}`, `Sets disputados: ${A.sets.length}`, `Formato: melhor de ${match.set_limit}`, `Duração: ${matchDuration(match)}`, match.finished_at ? "Partida finalizada" : "Partida em andamento"]
  info.forEach((item, i) => text(doc, item, M + 6 + i * ((PAGE_W - M * 2 - 8) / info.length), 27.7, { size: 8, bold: true, color: INK }))

  // Placar
  box(doc, M, 32, PAGE_W - M * 2, 22, PANEL, EDGE, 3)
  for (const side of ["A", "B"] as const) {
    const left = side === "A"
    doc.setFillColor(...SIDE_COLOR[side])
    doc.roundedRect(left ? M + 4 : PAGE_W - M - 6, 37, 2, 12, 1, 1, "F")
    text(doc, fit(doc, names[side], 90, 15, true), left ? M + 9 : PAGE_W - M - 9, 44, { size: 15, bold: true, align: left ? "left" : "right" })
    text(doc, side === "A" ? "Equipe A" : "Equipe B", left ? M + 9 : PAGE_W - M - 9, 49.5, { size: 8, color: MUTED, align: left ? "left" : "right" })
  }
  box(doc, 112, 35, 22, 14, ORANGE, undefined, 2)
  box(doc, 163, 35, 22, 14, ORANGE, undefined, 2)
  text(doc, String(won.A), 123, 45.6, { size: 20, bold: true, align: "center", color: WHITE })
  text(doc, String(won.B), 174, 45.6, { size: 20, bold: true, align: "center", color: WHITE })
  box(doc, 138, 37, 21, 7, PANEL_ALT, EDGE, 3.5)
  text(doc, "Resultado Final", 148.5, 41.7, { size: 6, bold: true, align: "center" })
  text(doc, A.setScores.map(s => `${s.team}-${s.opponent}`).join("   |   ") || "Sem sets registrados", 148.5, 52, { size: 7.5, bold: true, align: "center" })

  // Linha 1
  const y1 = 57
  const h1 = 58
  panel(doc, M, y1, 80, h1, "Resumo geral (comparativo)")
  const gaugeLabels = ["Aproveitamento de ações", "Eficiência ofensiva", "Eficiência defensiva", "Eficiência geral"]
  table(doc, M + 3, y1 + 10, [{ w: 38, align: "left" }, { w: 17 }, { w: 17 }], [{ text: "Indicador", fill: NAVY }, { text: names.A, fill: BLUE }, { text: names.B, fill: ORANGE }], gaugeLabels.map((label, i) => [label, `${A.gauges[i].pct}%`, `${B.gauges[i].pct}%`]), { rowH: 8.5, size: 6.5 })
  text(doc, "Ações positivas ÷ total de ações de cada equipe (passe C e erros contam como negativas).", M + 3, y1 + h1 - 4, { size: 5.2, color: MUTED, maxWidth: 74 })

  const px = M + 83
  panel(doc, px, y1, 118, h1, "Pontuação da partida")
  const totalPoints = A.score.A + A.score.B
  for (const [i, side] of (["A", "B"] as const).entries()) {
    const cx = px + 18 + i * 34
    const ratio = totalPoints ? reports[side].score[side] / totalPoints : 0
    donut(doc, cx, y1 + 28, 13, ratio, SIDE_COLOR[side])
    text(doc, String(reports[side].score[side]), cx, y1 + 28.8, { size: 12, bold: true, align: "center" })
    text(doc, fit(doc, names[side], 30, 7, true), cx, y1 + 47, { size: 7, bold: true, align: "center" })
    text(doc, `${pct(reports[side].score[side], totalPoints)}% dos pontos`, cx, y1 + 51.5, { size: 5.8, color: MUTED, align: "center" })
  }
  const direct = (r: Report) => r.points.rows.filter(row => row.key !== "adversario").reduce((sum, row) => sum + row.count, 0)
  const opponentErrors = (r: Report) => r.points.rows.find(row => row.key === "adversario")?.count ?? 0
  table(doc, px + 72, y1 + 12, [{ w: 22, align: "left" }, { w: 11.5 }, { w: 11.5 }], [{ text: "Origem", fill: NAVY }, { text: names.A, fill: BLUE }, { text: names.B, fill: ORANGE }], [["Pontos diretos", String(direct(A)), String(direct(B))], ["Erros do adversário", String(opponentErrors(A)), String(opponentErrors(B))], ["Total de pontos", String(A.score.A), String(B.score.B)]], { rowH: 7, size: 5.8, boldLast: true })

  const lx = px + 121
  const lw = PAGE_W - M - lx
  panel(doc, lx, y1, lw, h1, "Distribuição do levantamento")
  for (const [i, side] of (["A", "B"] as const).entries()) {
    const cx = lx + 3 + i * (lw / 2 - 1)
    const cw = lw / 2 - 4
    const report = reports[side]
    text(doc, fit(doc, names[side], cw, 7, true), cx + cw / 2, y1 + 13, { size: 7, bold: true, align: "center", color: side === "A" ? BLUE_TEXT : ORANGE_TEXT })
    box(doc, cx, y1 + 16, cw, 30, PANEL_ALT, SIDE_COLOR[side], 2)
    doc.setDrawColor(...EDGE)
    doc.setLineWidth(0.2)
    doc.line(cx + cw / 2, y1 + 16, cx + cw / 2, y1 + 46)
    doc.line(cx, y1 + 31, cx + cw, y1 + 31)
    const pctOf = (key: string) => `${pct(report.setting.byKey[key] ?? 0, report.setting.total)}%`
    const spots: Array<[string, number, number]> = [["P", 0.2, 0.22], ["M", 0.5, 0.22], ["O", 0.8, 0.22], ["F", 0.3, 0.74], ["S", 0.7, 0.74]]
    for (const [key, fx, fy] of spots) {
      box(doc, cx + cw * fx - 5.2, y1 + 16 + 30 * fy - 3.4, 10.4, 6.8, SIDE_COLOR[side], undefined, 1.5)
      text(doc, `${key} ${pctOf(key)}`, cx + cw * fx, y1 + 16 + 30 * fy + 1.4, { size: 5.4, bold: true, align: "center", color: WHITE })
    }
    text(doc, `${report.setting.total} levantamentos`, cx + cw / 2, y1 + 51, { size: 5.8, color: MUTED, align: "center" })
  }
  text(doc, "P ponta · M meio · O oposto · F fundo · S segunda", lx + lw / 2, y1 + h1 - 2.2, { size: 4.8, color: MUTED, align: "center" })

  // Linha 2
  const y2 = y1 + h1 + 3
  const h2 = 54
  panel(doc, M, y2, 139, h2, "Desempenho por fundamento")
  const skills: PlayerSkill[] = ["passe", "saque", "ataque", "bloqueio", "defesa"]
  const skillLabel: Record<string, string> = { passe: "Passe (Recepção)", saque: "Saque", ataque: "Ataque", bloqueio: "Bloqueio", defesa: "Defesa" }
  table(doc, M + 3, y2 + 10, [{ w: 37, align: "left" }, { w: 24 }, { w: 24 }, { w: 24 }, { w: 24 }], [{ text: "Fundamento", fill: NAVY }, { text: `${names.A} Qtd.`, fill: BLUE }, { text: "Eficiência", fill: BLUE }, { text: `${names.B} Qtd.`, fill: ORANGE }, { text: "Eficiência", fill: ORANGE }],
    skills.map(skill => { const a = efficiency(A, skill); const b = efficiency(B, skill); return [skillLabel[skill], String(a.total), `${a.eff}%`, String(b.total), `${b.eff}%`] }), { rowH: 7.2, size: 6.5 })

  const pointsX = M + 142
  panel(doc, pointsX, y2, 68, h2, "Pontos da partida (por fundamento)")
  const pointRows = ["ataque", "bloqueio", "saque", "adversario"]
  const pointLabels: Record<string, string> = { ataque: "Ataque", bloqueio: "Bloqueio", saque: "Saque", adversario: "Erro do adv." }
  const count = (rows: Row[], key: string) => rows.find(r => r.key === key)?.count ?? 0
  table(doc, pointsX + 3, y2 + 10, [{ w: 26, align: "left" }, { w: 17 }, { w: 17 }], [{ text: "Fundamento", fill: NAVY }, { text: names.A, fill: BLUE }, { text: names.B, fill: ORANGE }], [...pointRows.map(key => [pointLabels[key], String(count(A.points.rows, key)), String(count(B.points.rows, key))]), ["Total", String(A.score.A), String(B.score.B)]], { rowH: 7.2, size: 6.3, boldLast: true })

  const errorsX = pointsX + 71
  panel(doc, errorsX, y2, PAGE_W - M - errorsX, h2, "Erros da partida (por fundamento)")
  const errorKeys = ["passe", "saque", "ataque", "bloqueio"]
  const other = (r: Report) => r.errors.total - errorKeys.reduce((sum, key) => sum + count(r.errors.rows, key), 0)
  table(doc, errorsX + 3, y2 + 10, [{ w: 26, align: "left" }, { w: 17 }, { w: 17 }], [{ text: "Fundamento", fill: NAVY }, { text: names.A, fill: BLUE }, { text: names.B, fill: ORANGE }], [...errorKeys.map(key => [key === "passe" ? "Passe" : key === "saque" ? "Saque" : key === "ataque" ? "Ataque" : "Bloqueio", String(count(A.errors.rows, key)), String(count(B.errors.rows, key))]), ["Outros", String(other(A)), String(other(B))], ["Total", String(A.errors.total), String(B.errors.total)]], { rowH: 5.7, size: 6, boldLast: true })

  // Linha 3
  const y3 = y2 + h2 + 3
  const h3 = PAGE_H - M - y3
  panel(doc, M, y3, 100, h3, "Pontos por set")
  const setColumns = Math.max(A.setScores.length, 1)
  table(doc, M + 3, y3 + 9.5, [{ w: 32, align: "left" }, ...Array.from({ length: setColumns }, () => ({ w: (100 - 6 - 32) / setColumns }))], [{ text: "Set", fill: NAVY }, ...A.setScores.map(s => ({ text: String(s.set), fill: NAVY }))], [[names.A, ...A.setScores.map(s => String(s.team))], [names.B, ...A.setScores.map(s => String(s.opponent))]], { rowH: 5.2, size: 6 })

  panel(doc, M + 103, y3, PAGE_W - M * 2 - 103, h3, "Conclusão técnica")
  const lines = conclusions(ctx)
  lines.forEach((line, i) => {
    doc.setFillColor(...hex("#3ddc97"))
    doc.circle(M + 108, y3 + 12.2 + i * 5.4, 1.1, "F")
    text(doc, fit(doc, line, PAGE_W - M * 2 - 116, 6.2), M + 111.5, y3 + 13.3 + i * 5.4, { size: 6.2 })
  })
}

function conclusions(ctx: Context): string[] {
  const { names, reports, won } = ctx
  const A = reports.A
  const B = reports.B
  const lines: string[] = []
  const lead = (a: number, b: number): Side | null => (a === b ? null : a > b ? "A" : "B")
  const offense = lead(A.gauges[1].pct, B.gauges[1].pct)
  lines.push(offense ? `${names[offense]} apresentou maior consistência ofensiva (${reports[offense].gauges[1].pct}% vs ${reports[offense === "A" ? "B" : "A"].gauges[1].pct}%).` : `As equipes tiveram a mesma eficiência ofensiva (${A.gauges[1].pct}%).`)
  const advantages = (["saque", "bloqueio"] as const).flatMap(skill => {
    const a = efficiency(A, skill).eff
    const b = efficiency(B, skill).eff
    const side = lead(a, b)
    return side ? [`${skill === "saque" ? "no saque" : "no bloqueio"} para ${names[side]} (${Math.max(a, b)}% vs ${Math.min(a, b)}%)`] : []
  })
  lines.push(advantages.length ? `Vantagem ${advantages.join(" e ")}.` : "Saque e bloqueio tiveram eficiência equivalente entre as equipes.")
  const best = A.evolution.reduce<{ set: number; gap: number } | null>((acc, e) => (!acc || Math.abs(e.team - e.opponent) > Math.abs(acc.gap) ? { set: e.set, gap: e.team - e.opponent } : acc), null)
  if (best && best.gap !== 0) {
    const side: Side = best.gap > 0 ? "A" : "B"
    const e = A.evolution.find(item => item.set === best.set)
    lines.push(`${names[side]} foi mais eficiente no ${best.set}º set, com melhor aproveitamento geral (${side === "A" ? e?.team : e?.opponent}% vs ${side === "A" ? e?.opponent : e?.team}%).`)
  }
  const fewer = lead(B.errors.total, A.errors.total)
  lines.push(`${won.A === won.B ? "Sets empatados" : `${names[won.A > won.B ? "A" : "B"]} venceu mais sets (${Math.max(won.A, won.B)} a ${Math.min(won.A, won.B)})`}${fewer ? `; ${names[fewer]} errou menos (${reports[fewer].errors.total} vs ${reports[fewer === "A" ? "B" : "A"].errors.total} erros).` : "; mesmo número de erros."}`)
  return lines
}

function skillPanel(doc: jsPDF, ctx: Context, y: number, h: number, kind: "saque" | "ataque") {
  const { names, reports } = ctx
  const serve = kind === "saque"
  const key = serve ? "serve" : "attack"
  const blocks: Record<Side, SkillBlock> = { A: reports.A[key], B: reports.B[key] }
  panel(doc, M, y, PAGE_W - M * 2, h, serve ? "Análise do saque – origem e destino" : "Análise do ataque – origem, destino e tipo", ORANGE)
  const heads = (label: string): Head[] => [{ text: label, fill: NAVY }, { text: names.A, fill: BLUE }, { text: names.B, fill: ORANGE }]
  const cell = (rows: Row[], key: string) => { const row = rows.find(r => r.key === key); return row ? `${row.count} (${row.pct}%)` : "0 (0%)" }
  const typeKeys = Array.from(new Set([...blocks.A.types, ...blocks.B.types].map(r => r.key))).slice(0, 7)
  const typeRows = typeKeys.length ? typeKeys.map(key => [key, cell(blocks.A.types, key), cell(blocks.B.types, key)]) : [["Sem registros", "—", "—"]]
  const bottom = table(doc, M + 3, y + 10, [{ w: 30, align: "left" }, { w: 22 }, { w: 22 }], heads(serve ? "Tipo de saque" : "Tipo de ataque"), typeRows, { rowH: 5.6, size: 5.8 })
  void bottom
  const originKeys = serve ? ["P5", "P6", "P1"] : ["P4/P5", "P3/P6", "P2/P1"]
  const originLabel = (key: string) => key.replace("/", " / ")
  table(doc, M + 82, y + 10, [{ w: 24, align: "left" }, { w: 22 }, { w: 22 }], heads(serve ? "Origem (fundo)" : "Origem do ataque"), [...originKeys.map(key => [originLabel(key), cell(blocks.A.origins, key), cell(blocks.B.origins, key)]), ["Total", `${blocks.A.zoneTotal || blocks.A.origins.reduce((s, r) => s + r.count, 0)}`, `${blocks.B.zoneTotal || blocks.B.origins.reduce((s, r) => s + r.count, 0)}`]], { rowH: 5.6, size: 5.8, boldLast: true })
  const hx = M + 154
  text(doc, serve ? "Destino do saque (9 zonas) – %" : "Destino do ataque (9 zonas) – %", hx + (PAGE_W - M - hx - 3) / 2, y + 12.5, { size: 6.5, bold: true, align: "center" })
  const hw = (PAGE_W - M - hx - 9) / 2
  for (const [i, side] of (["A", "B"] as const).entries()) {
    const x = hx + i * (hw + 3)
    box(doc, x, y + 15, hw, 4.6, SIDE_COLOR[side], undefined, 1)
    text(doc, fit(doc, names[side], hw - 2, 6, true), x + hw / 2, y + 18.4, { size: 6, bold: true, align: "center", color: WHITE })
    heat(doc, x, y + 20.5, hw, h - 24, blocks[side], SIDE_COLOR[side])
  }
}

function lineChart(doc: jsPDF, ctx: Context, x: number, y: number, w: number, h: number) {
  const { reports, names } = ctx
  panel(doc, x, y, w, h, "Evolução do jogo (aproveitamento por set)")
  const sets = reports.A.evolution
  const plot = { x: x + 14, y: y + 14, w: w - 20, h: h - 28 }
  for (let v = 0; v <= 100; v += 20) {
    const py = plot.y + plot.h - (v / 100) * plot.h
    doc.setDrawColor(...EDGE)
    doc.setLineWidth(0.15)
    doc.line(plot.x, py, plot.x + plot.w, py)
    text(doc, `${v}%`, plot.x - 2, py + 1.3, { size: 5.5, color: MUTED, align: "right" })
  }
  const px = (i: number) => plot.x + (sets.length > 1 ? (i / (sets.length - 1)) * (plot.w - 10) + 5 : plot.w / 2)
  const py = (v: number) => plot.y + plot.h - (v / 100) * plot.h
  sets.forEach((e, i) => text(doc, `Set ${e.set}`, px(i), plot.y + plot.h + 5, { size: 6, align: "center" }))
  for (const side of ["A", "B"] as const) {
    const values = sets.map(e => (side === "A" ? e.team : e.opponent))
    doc.setDrawColor(...SIDE_COLOR[side])
    doc.setLineWidth(0.8)
    for (let i = 1; i < values.length; i++) doc.line(px(i - 1), py(values[i - 1]), px(i), py(values[i]))
    doc.setFillColor(...INK)
    values.forEach((v, i) => { doc.circle(px(i), py(v), 1.2, "F"); doc.setFillColor(...SIDE_COLOR[side]); doc.circle(px(i), py(v), 0.8, "F"); doc.setFillColor(...INK) })
  }
  for (const [i, side] of (["A", "B"] as const).entries()) {
    const lx = x + 4 + i * (w / 2 - 4)
    doc.setFillColor(...SIDE_COLOR[side])
    doc.circle(lx + 1.5, y + h - 2.6, 1.2, "F")
    text(doc, fit(doc, names[side], w / 2 - 14, 6.2), lx + 4, y + h - 1.6, { size: 6.2 })
  }
}

function diffChart(doc: jsPDF, ctx: Context, x: number, y: number, w: number, h: number, title: string, diffs: number[], tickEvery: number, boundaries: number[] = []) {
  const { names } = ctx
  panel(doc, x, y, w, h, title)
  const steps = Math.max(diffs.length - 1, 1)
  const span = Math.max(4, Math.ceil(Math.max(...diffs.map(Math.abs)) / 2) * 2 + 2)
  const plot = { x: x + 12, y: y + 11, w: w - 17, h: h - 22 }
  const xMax = Math.max(10, Math.ceil(steps / tickEvery) * tickEvery)
  const px = (i: number) => plot.x + (i / xMax) * plot.w
  const py = (d: number) => plot.y + ((span - d) / (2 * span)) * plot.h
  const zero = py(0)
  doc.setLineWidth(0.12)
  for (let v = -span; v <= span; v += span / 2 >= 1 ? Math.max(2, Math.round(span / 2 / 2) * 2) : 2) {
    doc.setDrawColor(...(v === 0 ? MUTED : EDGE))
    doc.line(plot.x, py(v), plot.x + plot.w, py(v))
    text(doc, v > 0 ? `+${v}` : String(v), plot.x - 1.5, py(v) + 1.2, { size: 5, color: MUTED, align: "right" })
  }
  for (let v = 0; v <= xMax; v += tickEvery) text(doc, String(v), px(v), plot.y + plot.h + 4, { size: 5, color: MUTED, align: "center" })
  boundaries.forEach(b => { doc.setDrawColor(...MUTED); doc.setLineDashPattern([0.6, 0.8], 0); doc.line(px(b), plot.y, px(b), plot.y + plot.h); doc.setLineDashPattern([], 0) })
  const fill = (poly: Array<[number, number]>, color: Rgb) => {
    doc.setFillColor(...mix(PANEL, color, 0.55))
    const [first, ...rest] = poly
    doc.lines(rest.map(([qx, qy], i) => [qx - (i ? rest[i - 1][0] : first[0]), qy - (i ? rest[i - 1][1] : first[1])] as [number, number]), first[0], first[1], [1, 1], "F", true)
  }
  for (let i = 1; i < diffs.length; i++) {
    const [d0, d1] = [diffs[i - 1], diffs[i]]
    const [x0, x1] = [px(i - 1), px(i)]
    if (d0 * d1 >= 0) {
      fill([[x0, zero], [x0, py(d0)], [x1, py(d1)], [x1, zero]], d0 + d1 >= 0 ? BLUE : ORANGE)
    } else {
      const xc = x0 + ((x1 - x0) * Math.abs(d0)) / (Math.abs(d0) + Math.abs(d1))
      fill([[x0, zero], [x0, py(d0)], [xc, zero]], d0 > 0 ? BLUE : ORANGE)
      fill([[xc, zero], [x1, py(d1)], [x1, zero]], d1 > 0 ? BLUE : ORANGE)
    }
  }
  doc.setLineWidth(0.6)
  for (let i = 1; i < diffs.length; i++) {
    doc.setDrawColor(...(diffs[i - 1] + diffs[i] >= 0 ? hex("#35b6ff") : ORANGE))
    doc.line(px(i - 1), py(diffs[i - 1]), px(i), py(diffs[i]))
  }
  const last = diffs[diffs.length - 1] ?? 0
  doc.setFillColor(...INK)
  doc.circle(px(steps), py(last), 1.3, "F")
  box(doc, Math.min(px(steps) - 5, x + w - 12), py(last) + (last >= 0 ? -7 : 2), 10, 5, last >= 0 ? hex("#35b6ff") : ORANGE, undefined, 1.5)
  text(doc, last > 0 ? `+${last}` : String(last), Math.min(px(steps), x + w - 7), py(last) + (last >= 0 ? -3.4 : 5.6), { size: 6, bold: true, align: "center", color: INK })
  for (const [i, side] of (["A", "B"] as const).entries()) {
    const lx = x + w - 4 - (i === 0 ? 62 : 28)
    doc.setFillColor(...SIDE_COLOR[side])
    doc.circle(lx, y + 3.5, 1.1, "F")
    text(doc, fit(doc, names[side], 24, 5.5), lx + 2, y + 4.6, { size: 5.5 })
  }
  text(doc, "Pontos", plot.x + plot.w / 2, y + h - 1, { size: 5.2, color: MUTED, align: "center" })
}

function pageTwo(doc: jsPDF, ctx: Context) {
  doc.addPage()
  pageBackground(doc)
  header(doc, "ANÁLISE COMPARATIVA DA PARTIDA")
  skillPanel(doc, ctx, 24, 64, "saque")
  skillPanel(doc, ctx, 91, 64, "ataque")
  const y = 158
  const h = PAGE_H - M - y
  lineChart(doc, ctx, M, y, 120, h)
  const { diffs, boundaries } = gameDiffs(ctx.records)
  diffChart(doc, ctx, M + 123, y, PAGE_W - M * 2 - 123, h, "Evolução do placar (diferença de pontos do jogo)", diffs, Math.max(5, Math.ceil(diffs.length / 5 / 5) * 5), boundaries)
}

function gameDiffs(records: ObserveRecord[]) {
  const events = pointEvents(records).map((event, index) => ({ ...event, index })).sort((a, b) => a.set - b.set || a.index - b.index)
  const diffs = [0]
  const boundaries: number[] = []
  let diff = 0
  events.forEach((event, i) => {
    if (i > 0 && event.set !== events[i - 1].set) boundaries.push(i)
    diff += event.winner === "A" ? 1 : -1
    diffs.push(diff)
  })
  return { diffs, boundaries }
}

function pageThree(doc: jsPDF, ctx: Context) {
  doc.addPage()
  pageBackground(doc)
  header(doc, "SEQUÊNCIA DE PONTUAÇÃO POR SET")
  const { names, reports, records } = ctx
  const sets = reports.A.sets
  const events = pointEvents(records)
  const rowH = 11
  const panelH = 14 + Math.max(sets.length, 1) * rowH
  panel(doc, M, 24, PAGE_W - M * 2, panelH, "Sequência de pontuação (por set)", ORANGE)
  for (const [i, side] of (["A", "B"] as const).entries()) {
    const lx = PAGE_W - M - 100 + i * 50
    doc.setFillColor(...SIDE_COLOR[side])
    doc.circle(lx, 27.5, 1.3, "F")
    text(doc, fit(doc, names[side], 42, 6), lx + 2.5, 28.6, { size: 6, bold: true })
  }
  sets.forEach((set, row) => {
    const rowY = 34 + row * rowH
    const points = events.filter(e => e.set === set)
    const result = reports.A.setScores.find(s => s.set === set)
    text(doc, `Set ${set}`, M + 4, rowY + 4.2, { size: 7, bold: true })
    text(doc, result ? `(${result.team}–${result.opponent})` : "", M + 4, rowY + 8.2, { size: 6, color: MUTED })
    const available = PAGE_W - M * 2 - 34
    const size = Math.min(7, available / Math.max(points.length, 1) - 0.5)
    points.forEach((p, i) => {
      const cx = M + 28 + i * (size + 0.5)
      doc.setFillColor(...SIDE_COLOR[p.winner])
      doc.roundedRect(cx, rowY, size, 7, 1, 1, "F")
      if (p.skill === "bloqueio" && p.kind === "ponto") {
        doc.setDrawColor(...INK)
        doc.setLineWidth(0.35)
        doc.roundedRect(cx - 0.3, rowY - 0.3, size + 0.6, 7.6, 1.2, 1.2, "S")
      }
      text(doc, String(i + 1), cx + size / 2, rowY + 4.6, { size: Math.min(5.5, size * 0.9), bold: true, align: "center", color: WHITE })
    })
  })
  text(doc, "Contorno escuro = ponto de bloqueio.", M + 4, 24 + panelH - 2.5, { size: 5.5, color: MUTED })

  const top = 24 + panelH + 3
  const available = PAGE_H - M - top
  const cols = 3
  const cw = (PAGE_W - M * 2 - (cols - 1) * 3) / cols
  const rows = Math.ceil(Math.max(sets.length, 1) / cols)
  const ch = (available - (rows - 1) * 3) / rows
  sets.forEach((set, i) => {
    const diffs = [0]
    let diff = 0
    for (const e of events.filter(item => item.set === set)) {
      diff += e.winner === "A" ? 1 : -1
      diffs.push(diff)
    }
    diffChart(doc, ctx, M + (i % cols) * (cw + 3), top + Math.floor(i / cols) * (ch + 3), cw, ch, `Evolução do placar – ${set}º set`, diffs, 5)
  })
}

export function drawComparativeReport(doc: jsPDF, match: ObserveMatch, records: ObserveRecord[]) {
  const reports: Record<Side, Report> = { A: buildReport(match, records, "A", "all"), B: buildReport(match, records, "B", "all") }
  const names: Record<Side, string> = { A: match.team_a_name, B: match.team_b_name }
  const won: Record<Side, number> = { A: 0, B: 0 }
  for (const s of reports.A.setScores) {
    if (s.team > s.opponent) won.A++
    else if (s.opponent > s.team) won.B++
  }
  const ctx: Context = { match, names, reports, records, won }
  pageOne(doc, ctx)
  pageTwo(doc, ctx)
  pageThree(doc, ctx)
}
