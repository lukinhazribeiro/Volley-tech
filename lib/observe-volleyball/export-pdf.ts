import type { ObserveMatch, ObserveRecord } from "./data"
import { effectiveRecords, matchScore } from "./scoring"
import { playerStats } from "./player-stats"
import { computeTGP } from "@/lib/tgp"

export async function exportObservePdf(match: ObserveMatch, records: ObserveRecord[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")])
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })
  const effective = effectiveRecords(records)
  doc.setFontSize(17)
  doc.text("Observe Volleyball — Relatório completo", 14, 15)
  doc.setFontSize(10)
  doc.text(`${match.team_a_name} × ${match.team_b_name} · ${new Date(match.created_at).toLocaleDateString("pt-BR")}`, 14, 22)
  const sets = Array.from(new Set(records.map(r => r.set_number))).sort((a, b) => a - b)
  autoTable(doc, { startY: 26, head: [["Set", match.team_a_name, match.team_b_name]], body: sets.map(set => { const score = matchScore(records, set); return [String(set), String(score.A), String(score.B)] }), styles: { fontSize: 8 } })
  for (const side of ["A", "B"] as const) {
    const team = side === "A" ? match.team_a : match.team_b
    for (const set of [0, ...sets]) {
      const actions = effective.filter(r => r.side === side && r.collector === "action" && (!set || r.set_number === set))
      doc.addPage()
      doc.setFontSize(14); doc.text(`Planilha individual — ${team.name} — ${set ? `set ${set}` : "geral"}`, 14, 15)
      autoTable(doc, { startY: 20, head: [["Atleta", "Passe A/B/C/E", "Saque C/P/E", "Ataque C/P/E", "Bloqueio C/P/E", "Defesa AT/CO/VL/E", "Levant. P/M/O/F/S/E", "TG", "TP", "TE", "TGP"]], body: team.players.map(player => {
        const s = playerStats(actions, player.number)
        const f = (x: { certo: number; ponto: number; erro: number }) => `${x.certo}/${x.ponto}/${x.erro}`
        return [`#${player.number} ${player.name}`, `${s.passes.A}/${s.passes.B}/${s.passes.C}/${s.passes.erro}`, f(s.skills.saque), f(s.skills.ataque), f(s.skills.bloqueio), `${s.defenses.AT}/${s.defenses.CO}/${s.defenses.VL}/${s.skills.defesa.erro}`, `${s.settings.P}/${s.settings.M}/${s.settings.O}/${s.settings.F}/${s.settings.S}/${s.skills.levantamento.erro}`, s.tg, s.tp, s.te, `${computeTGP(s)}%`]
      }), styles: { fontSize: 7, cellPadding: 2 } })
    }
  }
  doc.addPage(); doc.setFontSize(14); doc.text("Registros completos — todos os sets e equipes", 14, 15)
  autoTable(doc, { startY: 20, head: [["Set", "Equipe", "Coletor", "Fundamento", "Atleta", "Posição", "Resultado", "Origem", "Destino", "Detalhe", "Associação"]], body: effective.map(r => [String(r.set_number), r.side === "A" ? match.team_a_name : match.team_b_name, r.collector === "action" ? "Ação" : "Trajetória", r.skill, r.player_number === null ? "—" : `#${r.player_number} ${r.player_name ?? ""}`, r.position ?? "—", r.result ?? "—", r.origin ?? "—", r.destination?.toString() ?? "—", r.detail ?? "—", r.collector === "spatial" ? (r.linked_action_id ? "Associada" : "Pendente") : "—"]), styles: { fontSize: 7, cellPadding: 2 }, showHead: "everyPage" })
  doc.addPage(); doc.setFontSize(14); doc.text("Rastreabilidade dos registros", 14, 15)
  autoTable(doc, { startY: 20, head: [["ID", "Registrado em", "Resultado original", "ID da ação associada"]], body: records.map(r => [r.id, new Date(r.created_at).toLocaleString("pt-BR"), r.result ?? "—", r.linked_action_id ?? "—"]), styles: { fontSize: 7, cellPadding: 2 }, showHead: "everyPage" })
  doc.save(`observe-volleyball-${match.created_at.slice(0, 10)}.pdf`)
}
