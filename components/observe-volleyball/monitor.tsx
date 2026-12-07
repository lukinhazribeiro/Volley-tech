"use client"

import { useState } from "react"
import Link from "next/link"
import type { ObserveMatch, ObserveRecord } from "@/lib/observe-volleyball/data"
import { Summary, SkillAnalysis } from "./analysis-panels"
import { AnalysisReport } from "./analysis-report"
import { matchScore, linkedBlockError, effectiveRecords } from "@/lib/observe-volleyball/scoring"
import { attackDirection } from "@/lib/observe-volleyball/attack-directions"
import { PlayerSheet } from "./extra-analysis"
import { SettingDashboard } from "./setting-dashboard"
import { DefenseDashboard } from "./defense-dashboard"
import { RallyDashboard } from "./rally-dashboard"
import { ScoreProgression } from "./score-progression"
import { BlockDashboard } from "./block-dashboard"
import { exportObservePdf } from "@/lib/observe-volleyball/export-pdf"

type View = "resumo" | "saque" | "ataque" | "defesa" | "bloqueio" | "levantamento" | "transicao" | "atletas" | "relatorio" | "associacoes"
const views: Array<[View, string]> = [["resumo", "Resumo"], ["saque", "Saque"], ["ataque", "Ataque"], ["defesa", "Defesa"], ["bloqueio", "Bloqueio"], ["levantamento", "Levantamento"], ["transicao", "Transição / Rally"], ["atletas", "Atletas"], ["relatorio", "Relatório"], ["associacoes", "Associações"]]

export function Monitor({ match, records: allRecords }: { match: ObserveMatch; records: ObserveRecord[] }) {
  const [side, setSide] = useState<"A" | "B">("A")
  const [setNumber, setSetNumber] = useState("all")
  const [view, setView] = useState<View>("resumo")
  const [pdfError, setPdfError] = useState("")
  async function downloadPdf() {
    setPdfError("")
    try { await exportObservePdf(match, allRecords) } catch { setPdfError("Não foi possível gerar o PDF. Tente novamente.") }
  }
  const records = effectiveRecords(allRecords).filter(r => r.side === side && (setNumber === "all" || r.set_number === Number(setNumber)))
  const actions = records.filter(r => r.collector === "action")
  const spatial = records.filter(r => r.collector === "spatial").map(r => r.skill === "ataque" ? { ...r, detail: attackDirection(r.origin, r.destination) ?? "Não classificado" } : r)
  const pairedIds = new Set(spatial.map(r => r.linked_action_id).filter(Boolean))
  const pendingActions = actions.filter(r => (r.skill === "saque" || r.skill === "ataque") && !pairedIds.has(r.id))
  const pendingSpatial = spatial.filter(r => !r.linked_action_id)
  const score = matchScore(allRecords, setNumber === "all" ? undefined : Number(setNumber), match.score_adjustments)
  const actionSequence = allRecords.filter(r => r.collector === "action")
  const linkedBlocks = new Set(actionSequence.filter((r, i) => linkedBlockError(actionSequence[i - 1], r)).map(r => r.id))
  return <div className="obs-analysis"><div className="obs-analysis-controls"><div><span className="obs-analysis-brand">OBSERVE VOLLEYBALL</span><h2>PAINEL DE ANÁLISE</h2></div><div className="obs-analysis-filters"><label>Equipe <select className="field" value={side} onChange={e => setSide(e.target.value as "A" | "B")}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select></label><label>Set <select className="field" value={setNumber} onChange={e => setSetNumber(e.target.value)}><option value="all">Todos</option>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label></div></div><div className="obs-analysis-match"><span>{match.team_a_name}</span><strong>{score.A} × {score.B}</strong><span>{match.team_b_name}</span><small>Jogo: {new Date(match.created_at).toLocaleDateString("pt-BR")} · {setNumber === "all" ? "pontos registrados em todos os sets" : `set ${setNumber}`}</small></div><nav className="obs-analysis-tabs" aria-label="Painéis da análise">{views.map(([key, label]) => <button type="button" key={key} onClick={() => setView(key)} className={view === key ? "active" : ""} aria-pressed={view === key}>{label}</button>)}</nav>
    {view === "resumo" && <><ScoreProgression match={match} records={allRecords} setNumber={setNumber} /><Summary actions={actions} records={allRecords} side={side} setNumber={setNumber} /></>}
    {(view === "saque" || view === "ataque") && <SkillAnalysis skill={view} actions={actions} spatial={spatial} />}
    {view === "levantamento" && <SettingDashboard match={match} records={allRecords} side={side} setNumber={setNumber} />}
    {view === "defesa" && <DefenseDashboard match={match} records={allRecords} side={side} setNumber={setNumber} />}
    {view === "bloqueio" && <BlockDashboard match={match} records={allRecords} setNumber={setNumber} />}
    {view === "transicao" && <RallyDashboard match={match} records={allRecords} side={side} setNumber={setNumber} />}
    {view === "atletas" && <PlayerSheet team={side === "A" ? match.team_a : match.team_b} actions={actions} />}
    {view === "relatorio" && <><div className="flex flex-wrap items-center gap-2"><button type="button" className="button primary" onClick={() => void downloadPdf()}>Baixar PDF completo · ambas as equipes e todos os sets</button><Link className="button" href={`/volley-hub/historico?importar=observe&jogo=${match.id}`}>Enviar ao Hub histórico (IPTV e TGP)</Link></div>{pdfError && <p role="alert">{pdfError}</p>}<p className="obs-caption">O PDF completo inclui placar por set, planilhas individuais e todos os registros. O relatório abaixo usa os filtros selecionados. O envio ao Hub abre a importação com esta partida já marcada e calcula IPTV e TGP por atleta; reenviar atualiza os dados.</p><AnalysisReport match={match} records={allRecords} side={side} setNumber={setNumber} /></>}
    {view === "associacoes" && <section className="obs-analysis-panel"><h3>Registros e associações</h3><p className="obs-caption">{actions.length} ações · {spatial.length} trajetórias · {spatial.filter(r => r.linked_action_id).length} associadas · {pendingActions.length + pendingSpatial.length} aguardando par</p><p className="obs-caption">Ações e trajetórias são associadas pela ordem de registro dentro de cada set e fundamento, independentemente da equipe escolhida no coletor 2. A equipe vem do coletor 1; se alguma coleta for omitida, as associações seguintes podem não corresponder à jogada. Um bloqueio ponto imediatamente após um ataque adversário certo ou errado transforma esse ataque em erro nas estatísticas e conta como um único ponto. O resultado original permanece salvo.</p><div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Set</th><th>Fundamento</th><th>Atleta / resultado</th><th>Trajetória</th><th>Situação</th></tr></thead><tbody>{[...records].reverse().filter(r => r.collector === "action" || !r.linked_action_id).map(r => { const s = r.collector === "spatial" ? r : spatial.find(x => x.linked_action_id === r.id); const expected = r.skill === "ataque" || r.skill === "saque"; return <tr key={r.id}><td>{r.set_number}</td><td>{r.skill}</td><td>{r.player_number != null ? `#${r.player_number} ${r.player_name ?? ""}` : "—"}{r.result ? ` · ${r.result}` : ""}</td><td>{s ? `${s.origin} → ${s.destination} · ${s.detail ?? ""}` : "—"}</td><td>{linkedBlocks.has(r.id) ? "Mesmo ponto do erro de ataque anterior" : s && r.collector === "action" ? "Associada" : expected ? "Pendente" : "Registrada"}</td></tr> })}</tbody></table>{!records.length && <p className="obs-empty">Nenhum registro ainda. Comece por qualquer coletor.</p>}</div></section>}
  </div>
}
