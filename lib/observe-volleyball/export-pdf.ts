import type { jsPDF } from "jspdf"
import type { ObserveMatch, ObserveRecord, Side } from "./data"
import { effectiveRecords, linkedBlockError, matchScore } from "./scoring"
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

function scoreTimeline(records: ObserveRecord[], setNumber: number) {
  const actions = effectiveRecords(records).filter(r => r.collector === "action")
  const timeline = [{ A: 0, B: 0 }]
  const score = { A: 0, B: 0 }
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]
    if (action.set_number !== setNumber || linkedBlockError(actions[i - 1], action)) continue
    if (action.result === "ponto") score[action.side]++
    else if (action.result === "erro") score[action.side === "A" ? "B" : "A"]++
    else continue
    timeline.push({ ...score })
  }
  return timeline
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

function drawProgressionChart(doc: jsPDF, x: number, y: number, w: number, h: number, title: string, timeline: { A: number; B: number }[], nameA: string, nameB: string) {
  const plot = { x: x + 9, y: y + 12, w: w - 13, h: h - 20 }
  const last = timeline[timeline.length - 1]
  const maxY = Math.max(25, Math.ceil(Math.max(last.A, last.B) / 5) * 5)
  const steps = Math.max(timeline.length - 1, 1)
  const px = (i: number) => plot.x + (i / steps) * plot.w
  const py = (v: number) => plot.y + plot.h - (v / maxY) * plot.h

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  doc.text(title, x, y + 4)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text(`${last.A} × ${last.B}`, x + w, y + 4, { align: "right" })

  doc.setLineWidth(0.15)
  doc.setDrawColor(...GRID)
  doc.setFontSize(7)
  for (let v = 0; v <= maxY; v += 5) {
    doc.line(plot.x, py(v), plot.x + plot.w, py(v))
    doc.text(String(v), plot.x - 2, py(v) + 1, { align: "right" })
  }
  doc.text("Pontos disputados", plot.x + plot.w / 2, plot.y + plot.h + 6, { align: "center" })

  const series: [Rgb, "A" | "B"][] = [[ACCENT, "A"], [SLATE, "B"]]
  doc.setLineWidth(0.7)
  for (const [color, side] of series) {
    doc.setDrawColor(...color)
    for (let i = 1; i < timeline.length; i++) doc.line(px(i - 1), py(timeline[i - 1][side]), px(i), py(timeline[i][side]))
  }

  doc.setFontSize(7)
  doc.setFillColor(...ACCENT)
  doc.rect(x, y + 7, 3, 1.4, "F")
  doc.setTextColor(...INK)
  doc.text(nameA, x + 4.5, y + 8.2)
  const offset = x + 8 + doc.getTextWidth(nameA)
  doc.setFillColor(...SLATE)
  doc.rect(offset, y + 7, 3, 1.4, "F")
  doc.text(nameB, offset + 4.5, y + 8.2)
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
  const dateLabel = new Date(match.created_at).toLocaleDateString("pt-BR")
  const finished = Boolean(match.finished_at)

  const setScores = sets.map(set => ({ set, ...matchScore(records, set, match.score_adjustments) }))
  const won = { A: 0, B: 0 }
  for (const s of setScores) {
    if (s.A > s.B) won.A++
    else if (s.B > s.A) won.B++
  }

  const tableBase = {
    theme: "striped" as const,
    margin: { left: MARGIN, right: MARGIN, bottom: 16 },
    headStyles: { fillColor: INK, textColor: [255, 255, 255] as Rgb, fontStyle: "bold" as const, fontSize: 8 },
    footStyles: { fillColor: [255, 237, 225] as Rgb, textColor: INK, fontStyle: "bold" as const },
    alternateRowStyles: { fillColor: ZEBRA },
    styles: { fontSize: 8, cellPadding: 2, textColor: INK, lineColor: GRID },
    showHead: "everyPage" as const,
  }

  // Capa e resumo
  doc.setFillColor(...INK)
  doc.rect(0, 0, PAGE_WIDTH, 38, "F")
  doc.setFillColor(...ACCENT)
  doc.rect(0, 38, PAGE_WIDTH, 1.5, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(...ACCENT)
  doc.text("VOLLEYTECH · OBSERVE VOLLEYBALL", MARGIN, 14)
  doc.setFontSize(22)
  doc.setTextColor(255, 255, 255)
  doc.text(`${names.A} × ${names.B}`, MARGIN, 26)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(10)
  doc.setTextColor(212, 212, 216)
  doc.text(finished ? `Partida finalizada em ${new Date(match.finished_at as string).toLocaleDateString("pt-BR")} · iniciada em ${dateLabel}` : `Partida em andamento · iniciada em ${dateLabel} · dados parciais`, MARGIN, 33)

  const centerX = PAGE_WIDTH / 2
  doc.setFont("helvetica", "bold")
  doc.setFontSize(44)
  doc.setTextColor(...ACCENT)
  doc.text(String(won.A), centerX - 18, 66, { align: "center" })
  doc.setTextColor(...SLATE)
  doc.text(String(won.B), centerX + 18, 66, { align: "center" })
  doc.setTextColor(...MUTED)
  doc.setFontSize(20)
  doc.text("×", centerX, 65, { align: "center" })
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  doc.text(names.A, centerX - 18, 74, { align: "center", maxWidth: 80 })
  doc.text(names.B, centerX + 18, 74, { align: "center", maxWidth: 80 })
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text("sets vencidos", centerX, 80, { align: "center" })

  autoTable(doc, {
    ...tableBase,
    startY: 88,
    head: [["Set", names.A, names.B, "Vencedor", "Pontos disputados", "Registros"]],
    body: setScores.length
      ? setScores.map(s => [
          `Set ${s.set}`,
          String(s.A),
          String(s.B),
          s.A === s.B ? "—" : s.A > s.B ? names.A : names.B,
          String(scoreTimeline(records, s.set).length - 1),
          String(records.filter(r => r.set_number === s.set).length),
        ])
      : [["Nenhum registro", "", "", "", "", ""]],
  })

  const teamTotals = (["A", "B"] as const).map(side => {
    const actions = effective.filter(r => r.side === side && r.collector === "action")
    const total = aggregate(teams[side].players.map(p => playerStats(actions, p.number)))
    return [names[side], String(total.skills.saque.ponto), String(total.skills.ataque.ponto), String(total.skills.bloqueio.ponto), String(total.tg), String(total.tp), String(total.te), `${computeTGP(total)}%`]
  })
  autoTable(doc, {
    ...tableBase,
    startY: lastTableY(doc, 120) + 8,
    head: [["Equipe — total da partida", "Aces", "Ataques ponto", "Bloqueios ponto", "TG", "TP", "TE", "TGP"]],
    body: teamTotals,
  })

  // Evolução de cada set
  if (sets.length) {
    doc.addPage()
    sectionTitle(doc, "Evolução do jogo", "Pontuação acumulada de cada equipe ao longo dos pontos disputados em cada set")
    const cellW = (PAGE_WIDTH - MARGIN * 2 - 10) / 2
    const cellH = 80
    sets.forEach((set, index) => {
      const slot = index % 4
      if (index > 0 && slot === 0) {
        doc.addPage()
        sectionTitle(doc, "Evolução do jogo", "continuação")
      }
      const x = MARGIN + (slot % 2) * (cellW + 10)
      const y = 30 + Math.floor(slot / 2) * (cellH + 6)
      drawProgressionChart(doc, x, y, cellW, cellH, `Set ${set}`, scoreTimeline(records, set), names.A, names.B)
    })
  }

  // Planilhas individuais, geral e por set
  for (const side of ["A", "B"] as const) {
    const team = teams[side]
    for (const set of [0, ...sets]) {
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
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setDrawColor(...GRID)
    doc.setLineWidth(0.2)
    doc.line(MARGIN, PAGE_HEIGHT - 10, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 10)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7)
    doc.setTextColor(...MUTED)
    doc.text(`Volleytech · Observe Volleyball · ${names.A} × ${names.B} · gerado em ${new Date().toLocaleString("pt-BR")}`, MARGIN, PAGE_HEIGHT - 6)
    doc.text(`Página ${page} de ${pages}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 6, { align: "right" })
  }

  doc.save(`observe-volleyball-${slug(names.A)}-x-${slug(names.B)}-${match.created_at.slice(0, 10)}.pdf`)
}
