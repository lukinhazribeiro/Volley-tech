import type { jsPDF } from "jspdf"
import type { ObserveMatch, ObserveRecord, Side } from "./data"
import { effectiveRecords } from "./scoring"
import { COMPARATIVE_PAGES, drawComparativeReport } from "./comparative-pdf"
import { playerStats } from "./player-stats"
import { computeTGP } from "@/lib/tgp"

type Stats = ReturnType<typeof playerStats>
type Rgb = [number, number, number]

const PAGE_WIDTH = 297
const PAGE_HEIGHT = 210
const MARGIN = 12
const INK: Rgb = [24, 24, 27]
const ACCENT: Rgb = [248, 76, 0]
const SLATE: Rgb = [71, 85, 105]
const MUTED: Rgb = [113, 113, 122]
const ZEBRA: Rgb = [244, 244, 245]
const GRID: Rgb = [228, 228, 231]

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

function sectionTitle(doc: jsPDF, title: string, subtitle?: string) {
  doc.setFillColor(...ACCENT)
  doc.rect(MARGIN, 11, 1.6, subtitle ? 10 : 6, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(15)
  doc.setTextColor(...INK)
  doc.text(title, MARGIN + 4, 16)
  if (subtitle) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(...MUTED)
    doc.text(subtitle, MARGIN + 4, 21)
  }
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

  const tableBase = {
    theme: "striped" as const,
    margin: { left: MARGIN, right: MARGIN, bottom: 16 },
    headStyles: { fillColor: INK, textColor: [255, 255, 255] as Rgb, fontStyle: "bold" as const, fontSize: 8 },
    footStyles: { fillColor: [255, 237, 225] as Rgb, textColor: INK, fontStyle: "bold" as const },
    alternateRowStyles: { fillColor: ZEBRA },
    styles: { fontSize: 8, cellPadding: 2, textColor: INK, lineColor: GRID },
    showHead: "everyPage" as const,
  }

  // Relatório comparativo das duas equipes (páginas escuras)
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
      sectionTitle(doc, `Planilha individual — ${team.name}`, set ? `Set ${set}` : "Partida completa (todos os sets)")
      autoTable(doc, {
        ...tableBase,
        startY: 26,
        head: [STAT_HEAD],
        body: perPlayer.map(({ player, stats }) => statsRow(`#${player.number} ${player.name}`, stats)),
        foot: [statsRow("Total da equipe", aggregate(perPlayer.map(p => p.stats)))],
        showFoot: "lastPage",
        styles: { ...tableBase.styles, fontSize: 7.5 },
        columnStyles: { 0: { cellWidth: 48 } },
      })
      doc.setFont("helvetica", "normal")
      doc.setFontSize(7)
      doc.setTextColor(...MUTED)
      doc.text(LEGEND, MARGIN, lastTableY(doc, 100) + 6, { maxWidth: PAGE_WIDTH - MARGIN * 2 })
    }
  }

  // Registros completos
  doc.addPage()
  sectionTitle(doc, "Registros completos", "Todos os sets e equipes, na ordem em que foram coletados")
  autoTable(doc, {
    ...tableBase,
    startY: 26,
    head: [["Hora", "Set", "Equipe", "Coletor", "Fundamento", "Atleta", "Posição", "Resultado", "Origem", "Destino", "Detalhe", "Associação"]],
    body: effective.map(r => [
      new Date(r.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      String(r.set_number),
      names[r.side],
      r.collector === "action" ? "Ação" : "Trajetória",
      r.skill,
      r.player_number === null ? "—" : `#${r.player_number} ${r.player_name ?? ""}`,
      r.position ?? "—",
      r.result ?? "—",
      r.origin ?? "—",
      r.destination?.toString() ?? "—",
      r.detail ?? "—",
      r.collector === "spatial" ? (r.linked_action_id ? "Associada" : "Pendente") : "—",
    ]),
    styles: { ...tableBase.styles, fontSize: 7 },
  })

  // Rastreabilidade
  doc.addPage()
  sectionTitle(doc, "Rastreabilidade dos registros", "Identificadores, horário de coleta e resultado original antes de ajustes por bloqueio")
  autoTable(doc, {
    ...tableBase,
    startY: 26,
    head: [["ID", "Registrado em", "Resultado original", "ID da ação associada"]],
    body: records.map(r => [r.id, new Date(r.created_at).toLocaleString("pt-BR"), r.result ?? "—", r.linked_action_id ?? "—"]),
    styles: { ...tableBase.styles, fontSize: 7 },
  })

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
