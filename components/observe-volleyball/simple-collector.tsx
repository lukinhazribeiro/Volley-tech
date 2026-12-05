"use client"

import { useState } from "react"
import { Hand, Shield, Target, Users, Volleyball } from "lucide-react"
import type { NewRecord, ObserveMatch, ObserveRecord, Side, Skill } from "@/lib/observe-volleyball/data"
import { matchScore } from "@/lib/observe-volleyball/scoring"
import { currentServingSide } from "@/lib/observe-volleyball/lineup"

const choices: Array<{ skill: Skill; label: string; icon: typeof Volleyball; results: Array<[string, string]> }> = [
  { skill: "saque", label: "Saque", icon: Hand, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "passe", label: "Passe", icon: Volleyball, results: [["A", "A"], ["B", "B"], ["C", "C"], ["erro", "Erro"]] },
  { skill: "levantamento", label: "Levantamento", icon: Hand, results: [["P", "P"], ["M", "M"], ["O", "O"], ["F", "F"], ["S", "S"], ["erro", "Erro"]] },
  { skill: "ataque", label: "Ataque", icon: Target, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "bloqueio", label: "Bloqueio", icon: Shield, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "defesa", label: "Defesa", icon: Shield, results: [["auto", "Registrar"], ["erro", "Erro"]] },
]

const rivalSkills: Array<[Skill, string]> = [["saque", "Saque"], ["ataque", "Ataque"]]
const rivalResults: Array<[string, string]> = [["ponto", "Ponto"], ["erro", "Erro"]]

type Props = { match: ObserveMatch; records: ObserveRecord[]; setNumber: number; save: (record: NewRecord) => Promise<boolean>; busy: boolean; initialServer: Side; onInitialServerChange: (side: Side) => void }

// Modo simples: registra a equipe observada por fundamento e resultado, sem escolher atleta, e o saque, o ataque, os pontos e os erros do adversário.
export function SimpleCollector({ match, records, setNumber, save, busy, initialServer, onInitialServerChange }: Props) {
  const [mySide, setMySide] = useState<Side>("A")
  const [rivalSkill, setRivalSkill] = useState<Skill | null>(null)
  const [rivalResult, setRivalResult] = useState<string | null>(null)
  const rival: Side = mySide === "A" ? "B" : "A"
  const name = (side: Side) => (side === "A" ? match.team_a_name : match.team_b_name)
  const score = matchScore(records, setNumber, match.score_adjustments)
  const setActions = records.filter(r => r.collector === "action" && r.set_number === setNumber)
  const servingSide = currentServingSide(records, setNumber, initialServer)

  async function record(skill: Skill, side: Side, result: string) {
    const last = setActions.at(-1)
    const defenseType = last?.skill === "bloqueio" ? "CO" : last?.skill === "ataque" && last.side !== side ? "AT" : "VL"
    const isDefense = skill === "defesa"
    await save({ match_id: match.id, collector: "action", side, set_number: setNumber, skill, player_number: null, player_name: null, position: null, result: isDefense && result === "auto" ? defenseType : result, origin: null, destination: null, detail: isDefense ? defenseType : null })
  }

  async function recordRival() {
    if (rivalSkill) await record(rivalSkill, rival, rivalResult ?? "certo")
    else if (rivalResult) await record("adversario", rival, rivalResult)
    setRivalSkill(null)
    setRivalResult(null)
  }

  return <div className="obs-action">
    <div className="obs-scoreboard" aria-label={`Set ${setNumber}`}><div className="obs-team-name blue">{match.team_a_name}</div><div className="obs-score" aria-label={`Pontos de ${match.team_a_name}`}>{score.A}</div><div className="obs-set">SET {setNumber}</div><div className="obs-score" aria-label={`Pontos de ${match.team_b_name}`}>{score.B}</div><div className="obs-team-name orange">{match.team_b_name}</div></div>
    <p className="muted text-sm">Modo simples: escolha o fundamento e o resultado da equipe observada. Não é preciso selecionar atletas nem girar a quadra. Saque atual: {name(servingSide)}.</p>
    <div className="flex flex-wrap items-center gap-4">
      <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">Equipe observada<select className="field w-auto" value={mySide} onChange={e => setMySide(e.target.value as Side)}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select></label>
      {!setActions.some(r => r.skill === "saque" || r.result === "ponto" || r.result === "erro") && <label className="flex flex-wrap items-center gap-2 text-sm">Equipe que começa sacando<select className="field w-auto" value={initialServer} onChange={e => onInitialServerChange(e.target.value as Side)}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select></label>}
    </div>
    <div className="obs-action-rows">
      {choices.map(row => <div key={row.skill} className="obs-action-row"><div className="obs-action-label"><span><row.icon size={27} aria-hidden="true" /></span><strong>{row.label}</strong></div><div className="obs-action-results">{row.results.map(([value, label]) => <button type="button" key={value} className="obs-result" disabled={busy} onClick={() => void record(row.skill, mySide, value)}>{label}</button>)}</div></div>)}
      <div className="obs-action-row"><div className="obs-action-label"><span><Users size={27} aria-hidden="true" /></span><strong>Adversário ({name(rival)})</strong></div><div className="obs-action-results">
        {rivalSkills.map(([skill, label]) => <button type="button" key={skill} className={`obs-result${rivalSkill === skill ? " on" : ""}`} aria-pressed={rivalSkill === skill} disabled={busy} onClick={() => setRivalSkill(rivalSkill === skill ? null : skill)}>{label}</button>)}
        {rivalResults.map(([result, label]) => <button type="button" key={result} className={`obs-result${rivalResult === result ? " on" : ""}`} aria-pressed={rivalResult === result} disabled={busy} onClick={() => setRivalResult(rivalResult === result ? null : result)}>{label}</button>)}
        <button type="button" className="obs-result obs-confirm" disabled={busy || (!rivalSkill && !rivalResult)} onClick={() => void recordRival()}>OK</button>
      </div></div>
    </div>
  </div>
}
