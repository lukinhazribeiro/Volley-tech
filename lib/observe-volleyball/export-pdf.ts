import type { jsPDF } from "jspdf"
import type { ObserveMatch, ObserveRecord, Side } from "./data"
import { effectiveRecords } from "./scoring"
import { COMPARATIVE_PAGES, drawComparativeReport, header as drawReportHeader } from "./comparative-pdf"
import { playerStats } from "./player-stats"
import { computeTGP } from "@/lib/tgp"

type Stats = ReturnType<typeof playerStats>
type Rgb = [number, number, number]

const PAGE_WIDTH = 297
const PAGE_HEIGHT = 210
const MARGIN = 8
const TABLE_TOP = 38
const INK: Rgb = [11, 27, 51]
const NAVY: Rgb = [10, 42, 94]
const ORANGE: Rgb = [255, 122, 26]
const MUTED: Rgb = [81, 98, 125]
const SOFT: Rgb = [242, 245, 250]
const GRID: Rgb = [201, 211, 226]
const WHITE: Rgb = [255, 255, 255]

const STAT_HEAD = ["Atleta", "Passe A/B/C/E", "Saque C/P/E", "Ataque C/P/E", "Bloqueio C/P/E", "Defesa AT/CO/VL/E", "Levant. P/M/O/F/S/E", "TG", "TP", "TE", "TGP"]
const LEGEND = "C = certo · P = ponto · E = erro · AT/CO/VL = defesa de ataque, contra-ataque e vôlei · P/M/O/F/S = levantamento por tipo · TG = pontos feitos · TP = ações positivas · TE = erros"

const outcome = (x: { certo: number; ponto: number; erro: number }) => `${x.certo}/${x.ponto}/${x.erro}`

function statsRow(label: string, s: Stats): string[] {
  const { settings: st } = s
  return [
    label,
    `${s.passes.A}/${s.passes.B}/${s.passes.C}/${s.passes.erro}`,
    outcome(s.skills.saque),
    outcome(s.skills.ataque),
    outcome(s.skills.bloqueio),
    `${s.defenses.AT}/${s.defenses.CO}/${s.defenses.VL}/${s.skills.defesa.erro}`,
    `${st.P}/${st.M}/${st.O}/${st.F}/${st.S}/${s.skills.levantamento.erro}`,
    String(s.tg),
    String(s.tp),
    String(s.te),
    `${computeTGP(s)}%`,
  ]
}

function aggregate(list: Stats[]): Stats {
  const total = playerStats([], -1)
  for (const s of list) {
    for (const key of Object.keys(total.skills) as (keyof Stats["skills"])[]) {
      total.skills[key].certo += s.skills[key].certo
      total.skills[key].ponto += s.skills[key].ponto
      total.skills[key].erro += s.skills[key].erro
    }
    for (const key of Object.keys(total.passes) as (keyof Stats["passes"])[]) total.passes[key] += s.passes[key]
    for (const key of Object.keys(total.defenses) as (keyof Stats["defenses"])[]) total.defenses[key] += s.defenses[key]
    for (const key of Object.keys(total.settings) as (keyof Stats["settings"])[]) total.settings[key] += s.settings[key]
    total.tp += s.tp
    total.te += s.te
    total.tg += s.tg
  }
  return total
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
  const sets = Array.from(new Set(records.map(r => r.set_number))).sort((a, b) => a - b)
  const names: Record<Side, string> = { A: match.team_a_name, B: match.team_b_name }
  const teams: Record<Side, ObserveMatch["team_a"]> = { A: match.team_a, B: match.team_b }

  // Mesmo padrão do relatório de uma equipe: fundo branco, cabeçalho cinza-claro, total em azul-marinho e grade clara.
  const tableBase = {
    theme: "grid" as const,
    margin: { left: MARGIN, right: MARGIN, top: TABLE_TOP, bottom: 16 },
    headStyles: { fillColor: SOFT, textColor: INK, fontStyle: "bold" as const, fontSize: 7.5 },
    footStyles: { fillColor: NAVY, textColor: WHITE, fontStyle: "bold" as const },
    styles: { font: "helvetica", fontSize: 7.5, cellPadding: 1.6, textColor: INK, fillColor: WHITE, lineColor: GRID, lineWidth: 0.15, valign: "middle" as const },
    showHead: "everyPage" as const,
  }

  // Relatório comparativo das duas equipes
  drawComparativeReport(doc, match, records)

  // Planilhas individuais: geral e, só quando há mais de um set, uma por set (com um único set seria a mesma planilha repetida)
  const actionSets = Array.from(new Set(effective.filter(r => r.collector === "action").map(r => r.set_number))).sort((a, b) => a - b)
  const sheetSets = actionSets.length > 1 ? [0, ...actionSets] : [0]
  for (const side of ["A", "B"] as const) {
    const team = teams[side]
    for (const set of sheetSets) {
      const actions = effective.filter(r => r.side === side && r.collector === "action" && (!set || r.set_number === set))
      const perPlayer = team.players.map(player => ({ player, stats: playerStats(actions, player.number) }))
      doc.addPage()
      autoTable(doc, {
        ...tableBase,
        startY: TABLE_TOP,
        head: [STAT_HEAD],
        body: perPlayer.map(({ player, stats }) => statsRow(`#${player.number} ${player.name}`, stats)),
        foot: [statsRow("Total da equipe", aggregate(perPlayer.map(p => p.stats)))],
        showFoot: "lastPage",
        columnStyles: { 0: { cellWidth: 48, fontStyle: "bold" } },
        // Cada página da planilha (inclusive as de continuação) leva o mesmo cabeçalho do relatório.
        didDrawPage: () => {
          drawReportHeader(doc, "PLANILHA INDIVIDUAL DOS ATLETAS")
          sectionTitle(doc, `Planilha individual — ${team.name}`, set ? `Set ${set}` : "Partida completa (todos os sets)")
        },
      })
      doc.setFont("helvetica", "normal")
      doc.setFontSize(7)
      doc.setTextColor(...MUTED)
      doc.text(LEGEND, MARGIN, lastTableY(doc, 100) + 6, { maxWidth: PAGE_WIDTH - MARGIN * 2 })
    }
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
