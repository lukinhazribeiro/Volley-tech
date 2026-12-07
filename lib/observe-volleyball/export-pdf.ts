import type { jsPDF } from "jspdf"
import type { CellDef } from "jspdf-autotable"
import type { ObserveMatch, ObserveRecord, Side } from "./data"
import { athleteSheetGroups, athleteSheetLegend, buildAthleteSheet, buildReport, type Report } from "./report"
import { effectiveRecords } from "./scoring"
import { COMPARATIVE_PAGES, drawComparativeReport, header as drawReportHeader } from "./comparative-pdf"
import { playerStats } from "./player-stats"
import { buildRallyData, type RallyData } from "./rally-analysis"
import { computeTGP } from "@/lib/tgp"

type Stats = ReturnType<typeof playerStats>
type Rgb = [number, number, number]

const PAGE_WIDTH = 297
const PAGE_HEIGHT = 210
const MARGIN = 8
const COLUMN_GAP = 6
const TABLE_TOP = 38
const INK: Rgb = [11, 27, 51]
const NAVY: Rgb = [10, 42, 94]
const BLUE: Rgb = [31, 124, 242]
const ORANGE: Rgb = [255, 122, 26]
const BLUE_TEXT: Rgb = [24, 87, 184]
const ORANGE_TEXT: Rgb = [184, 78, 5]
const MUTED: Rgb = [81, 98, 125]
const SOFT: Rgb = [238, 242, 248]
const GRID: Rgb = [201, 211, 226]
const WHITE: Rgb = [255, 255, 255]

const LEGEND =
  "Destaque na cor da equipe = melhor valor do indicador (menos erros também é melhor). Aproveitamento = ações positivas ÷ total de ações · C = certo · AT/CO/VL = defesa de ataque, contra-ataque e vôlei · P/M/O/F/S = levantamento por tipo · K1 = side-out direto, K2 = defesa e contra-ataque, K3 = transição (rally continua)."

type Line = { label: string; a: string; b: string; better?: "high" | "low"; av?: number; bv?: number }
type Group = { title: string; lines: Line[] }

const pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0)
const total = (x: { certo: number; ponto: number; erro: number }) => x.certo + x.ponto + x.erro

function count(label: string, a: number, b: number, better?: "high" | "low"): Line {
  return { label, a: String(a), b: String(b), better, av: a, bv: b }
}

function percent(label: string, a: number, b: number): Line {
  return { label, a: `${a}%`, b: `${b}%`, better: "high", av: a, bv: b }
}

// Todas as ações da equipe, com ou sem atleta identificado (coleta simples não informa o número).
function teamStats(actions: ObserveRecord[]): Stats {
  const all = actions.filter(r => r.skill !== "adversario").map(r => ({ ...r, player_number: 0 }))
  return playerStats(all, 0)
}

const countOf = (block: { rows: Array<{ key: string; count: number }> }, key: string) => block.rows.find(r => r.key === key)?.count ?? 0

function rallyLine(label: string, key: "K1" | "K2" | "K3" | "DIR", a: RallyData, b: RallyData): Line {
  const ra = a.rows.find(r => r.key === key)
  const rb = b.rows.find(r => r.key === key)
  return {
    label,
    a: `${ra?.won ?? 0}/${ra?.count ?? 0} (${ra?.efficiency ?? 0}%)`,
    b: `${rb?.won ?? 0}/${rb?.count ?? 0} (${rb?.efficiency ?? 0}%)`,
    better: "high",
    av: ra?.efficiency ?? 0,
    bv: rb?.efficiency ?? 0,
  }
}

function ratioLine(label: string, a: { won: number; total: number; efficiency: number }, b: { won: number; total: number; efficiency: number }): Line {
  return { label, a: `${a.won}/${a.total} (${a.efficiency}%)`, b: `${b.won}/${b.total} (${b.efficiency}%)`, better: "high", av: a.efficiency, bv: b.efficiency }
}

function buildGroups(a: Stats, b: Stats, ra: RallyData, rb: RallyData, pa: Report, pb: Report) {
  const positive = (s: Stats, key: keyof Stats["skills"]) => pct(s.skills[key].certo + s.skills[key].ponto, total(s.skills[key]))
  const passTotal = (s: Stats) => s.passes.A + s.passes.B + s.passes.C + s.passes.erro
  const passEff = (s: Stats) => pct(s.passes.A + s.passes.B, passTotal(s))

  const attack: Group = {
    title: "Ataque",
    lines: [
      count("Total de ataques", total(a.skills.ataque), total(b.skills.ataque)),
      count("Pontos", a.skills.ataque.ponto, b.skills.ataque.ponto, "high"),
      count("Certos (bola em jogo)", a.skills.ataque.certo, b.skills.ataque.certo),
      count("Erros", a.skills.ataque.erro, b.skills.ataque.erro, "low"),
      percent("Aproveitamento", positive(a, "ataque"), positive(b, "ataque")),
    ],
  }
  const serve: Group = {
    title: "Saque",
    lines: [
      count("Total de saques", total(a.skills.saque), total(b.skills.saque)),
      count("Pontos (ace)", a.skills.saque.ponto, b.skills.saque.ponto, "high"),
      count("Certos (bola em jogo)", a.skills.saque.certo, b.skills.saque.certo),
      count("Erros", a.skills.saque.erro, b.skills.saque.erro, "low"),
      percent("Aproveitamento", positive(a, "saque"), positive(b, "saque")),
    ],
  }
  const pass: Group = {
    title: "Passe (recepção)",
    lines: [
      count("Total de recepções", passTotal(a), passTotal(b)),
      count("Passe A", a.passes.A, b.passes.A, "high"),
      count("Passe B", a.passes.B, b.passes.B),
      count("Passe C", a.passes.C, b.passes.C, "low"),
      count("Erros de recepção", a.passes.erro, b.passes.erro, "low"),
      percent("Aproveitamento (A + B)", passEff(a), passEff(b)),
    ],
  }
  const block: Group = {
    title: "Bloqueio",
    lines: [
      count("Total de bloqueios", total(a.skills.bloqueio), total(b.skills.bloqueio)),
      count("Pontos", a.skills.bloqueio.ponto, b.skills.bloqueio.ponto, "high"),
      count("Certos (toque / bola em jogo)", a.skills.bloqueio.certo, b.skills.bloqueio.certo),
      count("Erros", a.skills.bloqueio.erro, b.skills.bloqueio.erro, "low"),
      percent("Aproveitamento", positive(a, "bloqueio"), positive(b, "bloqueio")),
    ],
  }
  const totals: Group = {
    title: "Resumo geral",
    lines: [
      count("TG · pontos feitos", a.tg, b.tg, "high"),
      count("TP · ações positivas", a.tp, b.tp, "high"),
      count("TE · erros", a.te, b.te, "low"),
      percent("TGP · aproveitamento geral", computeTGP(a), computeTGP(b)),
    ],
  }

  const defense: Group = {
    title: "Defesa",
    lines: [
      count("Total de defesas", total(a.skills.defesa), total(b.skills.defesa)),
      count("Defesa de ataque (AT)", a.defenses.AT, b.defenses.AT),
      count("Defesa de contra-ataque (CO)", a.defenses.CO, b.defenses.CO),
      count("Defesa de vôlei (VL)", a.defenses.VL, b.defenses.VL),
      count("Erros", a.skills.defesa.erro, b.skills.defesa.erro, "low"),
      percent("Aproveitamento", positive(a, "defesa"), positive(b, "defesa")),
    ],
  }
  const setting: Group = {
    title: "Levantamento",
    lines: [
      count("Total de levantamentos", total(a.skills.levantamento), total(b.skills.levantamento)),
      count("Ponta (P)", a.settings.P, b.settings.P),
      count("Meio (M)", a.settings.M, b.settings.M),
      count("Oposto (O)", a.settings.O, b.settings.O),
      count("Fundo (F)", a.settings.F, b.settings.F),
      count("Segunda (S)", a.settings.S, b.settings.S),
      count("Erros", a.skills.levantamento.erro, b.skills.levantamento.erro, "low"),
      percent("Aproveitamento", positive(a, "levantamento"), positive(b, "levantamento")),
    ],
  }
  const transition: Group = {
    title: "Transição e rally (ganhos/total)",
    lines: [
      rallyLine("K1 · side-out direto", "K1", ra, rb),
      rallyLine("K2 · defesa e contra-ataque", "K2", ra, rb),
      rallyLine("K3 · transição (rally continua)", "K3", ra, rb),
      rallyLine("Ponto direto (sem ataque)", "DIR", ra, rb),
      ratioLine("Side-out (recebendo)", ra.sideOut, rb.sideOut),
      ratioLine("Break point (sacando)", ra.breakPoint, rb.breakPoint),
      percent("Rallies vencidos", ra.efficiency, rb.efficiency),
      count("Maior rally (defesas)", ra.longest, rb.longest),
    ],
  }

  const points: Group = {
    title: "Pontos e erros da partida",
    lines: [
      count("Pontos totais (placar)", pa.score.A, pb.score.B, "high"),
      count("Pontos de ataque", countOf(pa.points, "ataque"), countOf(pb.points, "ataque"), "high"),
      count("Pontos de bloqueio", countOf(pa.points, "bloqueio"), countOf(pb.points, "bloqueio"), "high"),
      count("Pontos de saque", countOf(pa.points, "saque"), countOf(pb.points, "saque"), "high"),
      count("Pontos por erro do adversário", countOf(pa.points, "adversario"), countOf(pb.points, "adversario"), "high"),
      count("Erros da equipe", pa.errors.total, pb.errors.total, "low"),
    ],
  }

  return { left: [totals, attack, serve, pass, block], right: [points, defense, setting, transition] }
}

function lastTableY(doc: jsPDF, fallback: number) {
  return (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? fallback
}

function sectionTitle(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(...ORANGE)
  doc.rect(MARGIN, 25, 1, 8, "F")
  doc.setFont("helvetica", "bolditalic")
  doc.setFontSize(11)
  doc.setTextColor(...NAVY)
  doc.text(title.toUpperCase(), MARGIN + 3.5, 28.6)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(...MUTED)
  doc.text(subtitle, MARGIN + 3.5, 32.4)
}

function slug(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase()
}

export async function exportObservePdf(match: ObserveMatch, records: ObserveRecord[]) {
  const [{ jsPDF: JsPdf }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")])
  const doc = new JsPdf({ orientation: "landscape", unit: "mm", format: "a4" })
  const effective = effectiveRecords(records)
  const names: Record<Side, string> = { A: match.team_a_name, B: match.team_b_name }
  const actionsOf = (side: Side) => effective.filter(r => r.side === side && r.collector === "action")

  // Relatório comparativo das duas equipes (3 páginas)
  drawComparativeReport(doc, match, records)

  // Uma única planilha comparativa: cada indicador mostra as duas equipes lado a lado, sem repetir por equipe ou por set.
  const groups = buildGroups(
    teamStats(actionsOf("A")),
    teamStats(actionsOf("B")),
    buildRallyData(records, "A", "all"),
    buildRallyData(records, "B", "all"),
    buildReport(match, records, "A", "all"),
    buildReport(match, records, "B", "all"),
  )

  doc.addPage()
  const tableWidth = (PAGE_WIDTH - MARGIN * 2 - COLUMN_GAP) / 2
  const valueWidth = 34
  const headed = new Set<number>()

  const drawTable = (list: Group[], x: number) => {
    const meta: Array<Line | null> = []
    const body = list.flatMap(group => {
      meta.push(null)
      const title = { content: group.title.toUpperCase(), colSpan: 3, styles: { fillColor: SOFT, textColor: NAVY, fontStyle: "bold" as const } }
      const rows = group.lines.map(line => {
        meta.push(line)
        return [line.label, line.a, line.b]
      })
      return [[title], ...rows]
    })

    autoTable(doc, {
      theme: "grid",
      startY: TABLE_TOP,
      tableWidth,
      margin: { left: x, right: PAGE_WIDTH - x - tableWidth, top: TABLE_TOP, bottom: 14 },
      head: [[
        { content: "Indicador", styles: { fillColor: NAVY, textColor: WHITE, halign: "left" as const } },
        { content: names.A, styles: { fillColor: BLUE, textColor: WHITE, halign: "center" as const } },
        { content: names.B, styles: { fillColor: ORANGE, textColor: WHITE, halign: "center" as const } },
      ]],
      body,
      styles: { font: "helvetica", fontSize: 6.8, cellPadding: 0.9, textColor: INK, fillColor: WHITE, lineColor: GRID, lineWidth: 0.15, valign: "middle" },
      headStyles: { fontStyle: "bold", fontSize: 7.2 },
      columnStyles: {
        0: { cellWidth: tableWidth - valueWidth * 2 },
        1: { cellWidth: valueWidth, halign: "center" },
        2: { cellWidth: valueWidth, halign: "center" },
      },
      didParseCell: data => {
        if (data.section !== "body" || data.column.index === 0) return
        const line = meta[data.row.index]
        if (!line || !line.better || line.av === undefined || line.bv === undefined || line.av === line.bv) return
        const aWins = line.better === "high" ? line.av > line.bv : line.av < line.bv
        const winnerColumn = aWins ? 1 : 2
        if (data.column.index !== winnerColumn) return
        data.cell.styles.fontStyle = "bold"
        data.cell.styles.textColor = aWins ? BLUE_TEXT : ORANGE_TEXT
      },
      didDrawPage: () => {
        const page = doc.getCurrentPageInfo().pageNumber
        if (headed.has(page)) return
        headed.add(page)
        drawReportHeader(doc, "PLANILHA COMPARATIVA DAS EQUIPES")
        sectionTitle(doc, "Planilha comparativa das equipes", "Partida completa (todos os sets)")
      },
    })
  }

  drawTable(groups.left, MARGIN)
  const leftEnd = lastTableY(doc, TABLE_TOP)
  drawTable(groups.right, MARGIN + tableWidth + COLUMN_GAP)
  const rightEnd = lastTableY(doc, TABLE_TOP)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(6.5)
  doc.setTextColor(...MUTED)
  doc.text(LEGEND, MARGIN, Math.min(Math.max(leftEnd, rightEnd) + 5, PAGE_HEIGHT - 14), { maxWidth: PAGE_WIDTH - MARGIN * 2 })

  // Uma única planilha de atletas por equipe, somando todos os sets da partida.
  for (const side of ["A", "B"] as const) {
    const team = side === "A" ? match.team_a : match.team_b
    const rosterNumbers = new Set(team.players.map(p => p.number))
    const actions = actionsOf(side)
    const extras = actions.filter(r => r.skill !== "adversario" && (r.player_number === null || !rosterNumbers.has(r.player_number)))
    const extraId = "outros-registros"
    const sheet = buildAthleteSheet(
      extras.length ? { ...team, players: [...team.players, { id: extraId, number: 0, name: "", team: team.side }] } : team,
      extras.length ? [...actions.filter(r => !extras.includes(r)), ...extras.map(r => ({ ...r, player_number: 0 }))] : actions,
    )
    const rows = sheet.rows.map(row => (row.id === extraId ? { ...row, name: "Sem atleta / fora da escalação" } : row))

    doc.addPage()
    const title = `Planilha dos atletas · ${names[side]}`
    const groupHead: CellDef[] = [
      { content: "Atleta", rowSpan: 2, styles: { halign: "left", valign: "middle" } },
      ...athleteSheetGroups.map((g): CellDef => ({ content: g.label, colSpan: g.columns.length, styles: { halign: "center", fillColor: NAVY, textColor: WHITE } })),
    ]
    const columnHead: CellDef[] = athleteSheetGroups.flatMap(g => g.columns.map((c): CellDef => ({ content: c, styles: { halign: "right" } })))
    const lastColumn = sheet.totals.length + 1

    autoTable(doc, {
      theme: "grid",
      startY: TABLE_TOP,
      tableWidth: PAGE_WIDTH - MARGIN * 2,
      margin: { left: MARGIN, right: MARGIN, top: TABLE_TOP, bottom: 14 },
      head: [groupHead, columnHead],
      body: rows.map(row => [row.name, ...row.values.map(String), row.tgp]),
      foot: [["Equipe", ...sheet.totals.map(String), sheet.totalTgp]],
      showFoot: "lastPage",
      styles: { font: "helvetica", fontSize: 6.8, cellPadding: 1, textColor: INK, fillColor: WHITE, lineColor: GRID, lineWidth: 0.15, valign: "middle" },
      headStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" },
      footStyles: { fillColor: NAVY, textColor: WHITE, fontStyle: "bold" },
      columnStyles: Object.fromEntries(Array.from({ length: lastColumn + 1 }, (_, i) => [i, i === 0 ? { cellWidth: 48, fontStyle: "bold" as const } : { halign: "right" as const }])),
      didParseCell: data => {
        if (data.section === "body" && data.column.index === lastColumn) data.cell.styles.fontStyle = "bold"
      },
      didDrawPage: () => {
        drawReportHeader(doc, "PLANILHA DOS ATLETAS")
        sectionTitle(doc, title, "Partida completa (todos os sets)")
      },
    })

    doc.setFont("helvetica", "normal")
    doc.setFontSize(6.5)
    doc.setTextColor(...MUTED)
    doc.text(athleteSheetLegend, MARGIN, Math.min(lastTableY(doc, TABLE_TOP) + 5, PAGE_HEIGHT - 14), { maxWidth: PAGE_WIDTH - MARGIN * 2 })
  }

  const pages = doc.getNumberOfPages()
  for (let page = COMPARATIVE_PAGES + 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setDrawColor(...GRID)
    doc.setLineWidth(0.2)
    doc.line(MARGIN, PAGE_HEIGHT - 10, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 10)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7)
    doc.setTextColor(...MUTED)
    doc.text(`Volleytech · Observe Volleyball · ${names.A} × ${names.B} · gerado em ${new Date().toLocaleString("pt-BR")}`, MARGIN, PAGE_HEIGHT - 6)
    doc.text(`Página ${page - COMPARATIVE_PAGES} de ${pages - COMPARATIVE_PAGES}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 6, { align: "right" })
  }

  doc.save(`observe-volleyball-${slug(names.A)}-x-${slug(names.B)}-${match.created_at.slice(0, 10)}.pdf`)
}
