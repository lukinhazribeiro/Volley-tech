"use client"

import { useState } from "react"
import { Hand, Shield, Target, Users, Volleyball } from "lucide-react"
import type { TeamConfig } from "@/lib/video-scout/match"
import { rotateTeamClockwise } from "@/lib/video-scout/match"
import type { Posicao } from "@/lib/video-scout/types"
import type { NewRecord, ObserveMatch, ObserveRecord, Side, Skill } from "@/lib/observe-volleyball/data"
import { matchScore } from "@/lib/observe-volleyball/scoring"
import { TeamEditor } from "@/components/scout-action/team-editor"

const positions: Record<Side, Posicao[]> = { A: ["P5", "P4", "P6", "P3", "P1", "P2"], B: ["P2", "P1", "P3", "P6", "P4", "P5"] }
const choices: Array<{ skill: Skill; label: string; icon: typeof Volleyball; results: Array<[string, string]> }> = [
  { skill: "passe", label: "Passe", icon: Volleyball, results: [["A", "A"], ["B", "B"], ["C", "C"], ["erro", "Erro"]] },
  { skill: "saque", label: "Saque", icon: Hand, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "ataque", label: "Ataque", icon: Target, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "bloqueio", label: "Bloqueio", icon: Shield, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "defesa", label: "Defesa", icon: Shield, results: [["auto", "Registrar"], ["erro", "Erro"]] },
  { skill: "levantamento", label: "Levantamento", icon: Hand, results: [["P", "P"], ["M", "M"], ["O", "O"], ["F", "F"], ["S", "S"], ["erro", "Erro"]] },
  { skill: "adversario", label: "Adversário", icon: Users, results: [["erro", "Erro"], ["ponto", "Ponto"]] },
]

type Props = { match: ObserveMatch; records: ObserveRecord[]; setNumber: number; save: (record: NewRecord) => Promise<boolean>; rotate: (side: Side, team: TeamConfig) => Promise<void>; busy: boolean }
export function ActionCollector({ match, records, setNumber, save, rotate, busy }: Props) {
  const [editing, setEditing] = useState<{ side: Side; team: TeamConfig } | null>(null)
  const score = matchScore(records, setNumber)
  const [selection, setSelection] = useState<{ side: Side; position: Posicao } | null>(null)
  const [opponentSide, setOpponentSide] = useState<Side>("A")
  const [setterSide, setSetterSide] = useState<Side>("A")
  const team = selection?.side === "B" ? match.team_b : match.team_a
  const player = selection ? team.players.find(p => p.id === team.formation[selection.position]) : undefined
  const setterTeam = setterSide === "A" ? match.team_a : match.team_b
  const setterPosition = (Object.keys(setterTeam.formation) as Posicao[]).find(pos =>
    setterTeam.players.some(p => p.id === setterTeam.formation[pos] && p.role === "levantador"),
  )
  const setter = setterPosition ? setterTeam.players.find(p => p.id === setterTeam.formation[setterPosition]) : undefined
  async function record(skill: Skill, result: string) {
    const isOpponent = skill === "adversario"
    const autoSetter = skill === "levantamento" && !player
    const athlete = autoSetter ? setter : player
    const position = autoSetter ? setterPosition : selection?.position
    if (!isOpponent && (!athlete || !position)) return
    const side = isOpponent ? opponentSide : autoSetter ? setterSide : selection!.side
    const lastAction = records.filter(r => r.collector === "action" && r.set_number === setNumber).at(-1)
    const defenseType = lastAction?.skill === "bloqueio" ? "CO" : lastAction?.skill === "ataque" && lastAction.side !== side ? "AT" : "VL"
    const ok = await save({ match_id: match.id, collector: "action", side, set_number: setNumber, skill, player_number: isOpponent ? null : athlete!.number, player_name: isOpponent ? null : athlete!.name, position: isOpponent ? null : position!, result: skill === "defesa" && result === "auto" ? defenseType : result, origin: null, destination: null, detail: skill === "defesa" ? defenseType : null })
    if (ok) setSelection(null)
  }
  return <div className="obs-action">
    <div className="obs-scoreboard" aria-label={`Set ${setNumber}`}><div className="obs-team-name blue">{match.team_a_name}</div><div className="obs-score" aria-label={`Pontos de ${match.team_a_name}`}>{score.A}</div><div className="obs-set">SET {setNumber}</div><div className="obs-score" aria-label={`Pontos de ${match.team_b_name}`}>{score.B}</div><div className="obs-team-name orange">{match.team_b_name}</div></div>
    <p className="sr-only">Selecione uma atleta na quadra e depois registre o fundamento e o resultado. O placar acompanha pontos e erros registrados.</p>
    <div className="obs-action-court">{(["A", "B"] as const).map(side => {
      const t = side === "A" ? match.team_a : match.team_b
      return <div key={side} className={`obs-court-half ${side === "B" ? "right" : ""}`} aria-label={`Formação de ${t.name}`}>
        {positions[side].map(pos => { const p = t.players.find(x => x.id === t.formation[pos]); const selected = selection?.side === side && selection.position === pos; return <button key={pos} type="button" disabled={!p || busy} onClick={() => setSelection({ side, position: pos })} aria-pressed={selected} aria-label={`${t.name}, ${pos}, ${p ? `${p.number} ${p.name}` : "posição vazia"}`} className={`obs-player ${selected ? "selected" : ""}`}><span className="obs-position">{pos}</span><span className={`obs-number ${side === "B" ? "away" : ""} ${p?.role === "libero" ? "libero" : ""}`}>{p?.number ?? "—"}</span>{p?.role === "levantador" && <span className="obs-setter">LEV</span>}<span className="obs-role">{p?.role === "libero" ? "LÍBERO" : p?.role ?? "VAZIA"}</span></button> })}
      </div>
    })}</div>
    <div className="obs-rotation">{(["A", "B"] as const).map(side => { const t = side === "A" ? match.team_a : match.team_b; return <div key={side} className="flex flex-wrap gap-2"><button type="button" className="button" disabled={busy} onClick={() => { setSelection(null); void rotate(side, rotateTeamClockwise(t)) }}>Girar {t.name}</button><button type="button" className="button" disabled={busy} onClick={() => setEditing({ side, team: t })}>Editar {t.name}</button></div> })}<span aria-live="polite">{player && selection ? `${team.name} · #${player.number} ${player.name} · ${selection.position}` : "Selecione uma atleta"}</span></div>
    {editing && <TeamEditor team={editing.team} title={`Editar ${editing.team.name}`} accent={editing.side === "A" ? "sky" : "orange"} onChange={patch => setEditing(current => current ? { ...current, team: { ...current.team, ...patch } } : null)} onClose={() => { setSelection(null); void rotate(editing.side, editing.team); setEditing(null) }} />}
    <p className="muted text-sm">A defesa é classificada pela ação imediatamente anterior: ataque adversário, bloqueio ou volume.</p>
    <div className="obs-action-rows">{choices.map(row => <div key={row.skill} className="obs-action-row"><div className="obs-action-label"><span><row.icon size={27} aria-hidden="true" /></span><strong>{row.label}</strong></div>{row.skill === "adversario" && <select aria-label="Equipe adversária da ação" className="field obs-opponent-select" value={opponentSide} onChange={e => setOpponentSide(e.target.value as Side)}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select>}{row.skill === "levantamento" && !player && <select aria-label="Equipe do levantamento automático" className="field obs-opponent-select" value={setterSide} onChange={e => setSetterSide(e.target.value as Side)}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select>}<div className="obs-action-results">{row.results.map(([value, label]) => <button type="button" key={value} className="obs-result" disabled={busy || (row.skill !== "adversario" && !player && !(row.skill === "levantamento" && setter))} onClick={() => void record(row.skill, value)}>{label}</button>)}</div></div>)}</div>
  </div>
}
