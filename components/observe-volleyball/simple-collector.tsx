"use client"

import { useState } from "react"
import { Hand, Shield, Target, Undo2, Users, Volleyball } from "lucide-react"
import type { TeamConfig } from "@/lib/video-scout/match"
import { effectiveFormation, rotateTeamClockwise } from "@/lib/video-scout/match"
import type { Posicao } from "@/lib/video-scout/types"
import type { NewRecord, ObserveMatch, ObserveRecord, Side, Skill } from "@/lib/observe-volleyball/data"
import { matchScore } from "@/lib/observe-volleyball/scoring"
import { currentServingSide, onCourtSetter, serveGainedBy } from "@/lib/observe-volleyball/lineup"
import { TeamEditor } from "@/components/scout-action/team-editor"

const positions: Record<Side, Posicao[]> = { A: ["P5", "P4", "P6", "P3", "P1", "P2"], B: ["P2", "P1", "P3", "P6", "P4", "P5"] }

const choices: Array<{ skill: Skill; label: string; icon: typeof Volleyball; results: Array<[string, string]> }> = [
  { skill: "saque", label: "Saque", icon: Hand, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "passe", label: "Passe", icon: Volleyball, results: [["A", "A"], ["B", "B"], ["C", "C"], ["erro", "Erro"]] },
  { skill: "levantamento", label: "Levantamento", icon: Hand, results: [["P", "P"], ["M", "M"], ["O", "O"], ["F", "F"], ["S", "S"], ["erro", "Erro"]] },
  { skill: "ataque", label: "Ataque", icon: Target, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "bloqueio", label: "Bloqueio", icon: Shield, results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "defesa", label: "Defesa", icon: Shield, results: [["auto", "Registrar"], ["erro", "Erro"]] },
]

const rivalSkills: Array<[Skill, string]> = [["saque", "Saque"], ["ataque", "Ataque"], ["bloqueio", "Bloqueio"], ["passe", "Passe"]]
// Resultados que ainda podem ser trocados por Erro (ou Ponto) logo depois do toque no adversário.
const openResults = ["certo", "AT", "CO", "VL"]
const setterFeeders: Skill[] = ["passe", "defesa"]
const rivalResults: Array<[string, string]> = [["ponto", "Ponto"], ["erro", "Erro"]]

type Props = { match: ObserveMatch; records: ObserveRecord[]; setNumber: number; save: (record: NewRecord) => Promise<boolean>; rotate: (side: Side, team: TeamConfig) => Promise<void>; busy: boolean; initialServer: Side; onInitialServerChange: (side: Side) => void; onUndo: () => Promise<void>; onReplaceLast: (record: NewRecord) => Promise<boolean> }

const skillLabels: Record<string, string> = { ...Object.fromEntries(choices.map(c => [c.skill, c.label])), adversario: "Adversário" }
const resultLabels: Record<string, string> = { certo: "Certo", ponto: "Ponto", erro: "Erro", AT: "Defesa de ataque", CO: "Cobertura", VL: "Volume" }

// Modo simples: registra a equipe observada por fundamento e resultado, sem escolher atleta, e o saque, o ataque, o bloqueio, os pontos e os erros do adversário. A quadra mostra o rodízio só para referência visual.
export function SimpleCollector({ match, records, setNumber, save, rotate, busy, initialServer, onInitialServerChange, onUndo, onReplaceLast }: Props) {
  const [editing, setEditing] = useState<{ side: Side; team: TeamConfig } | null>(null)
  const [mySide, setMySide] = useState<Side>("A")
  const rival: Side = mySide === "A" ? "B" : "A"
  const name = (side: Side) => (side === "A" ? match.team_a_name : match.team_b_name)
  const score = matchScore(records, setNumber, match.score_adjustments)
  const setActions = records.filter(r => r.collector === "action" && r.set_number === setNumber)
  const servingSide = currentServingSide(records, setNumber, initialServer)
  const lastAction = setActions.at(-1)
  const lastLabel = lastAction ? `${name(lastAction.side)} · ${skillLabels[lastAction.skill] ?? lastAction.skill} · ${lastAction.result ? (resultLabels[lastAction.result] ?? lastAction.result) : "sem resultado"}` : "nenhum registro neste set"

  function makeRow(skill: Skill, side: Side, result: string, detail: string | null = null, player: { number: number; name: string } | null = null, position: string | null = null): NewRecord {
    return { match_id: match.id, collector: "action", side, set_number: setNumber, skill, player_number: player?.number ?? null, player_name: player?.name ?? null, position, result, origin: null, destination: null, detail }
  }

  // Levantamento automático: passe ou defesa seguido de ataque da mesma equipe é levantado pelo levantador em quadra (ou pela equipe, se não houver).
  function setting(side: Side): NewRecord {
    const { position, player } = onCourtSetter(side === "A" ? match.team_a : match.team_b)
    return makeRow("levantamento", side, "certo", "auto", player ? { number: player.number, name: player.name } : null, player && position ? position : null)
  }

  // Passe seguido de passe da outra equipe (A depois de B ou B depois de A, também depois de uma defesa): a bola passou direto sem ataque.
  // O primeiro toque vira ataque de bola de graça (BG) da equipe que passou e o segundo vira defesa de volume (VL) da equipe que respondeu.
  function volumeChain(previous: ObserveRecord | undefined, side: Side, result: string): NewRecord[] | null {
    const open = previous && previous.result !== "ponto" && previous.result !== "erro" ? previous : undefined
    if (!open || open.side === side || !setterFeeders.includes(open.skill)) return null
    return [makeRow("ataque", open.side, "certo", "BG"), makeRow("defesa", side, result === "erro" ? "erro" : "VL", "VL")]
  }

  // Passe do adversário: o que ele significa depende da jogada anterior.
  function rivalPasseRows(previous: ObserveRecord | undefined): NewRecord[] {
    const open = previous && previous.result !== "ponto" && previous.result !== "erro" ? previous : undefined
    const defense = (type: string) => makeRow("defesa", rival, type, type)
    if (!open) return [makeRow("passe", rival, "certo")]
    if (open.side === rival) return [open.skill === "bloqueio" ? defense("CO") : makeRow("passe", rival, "certo")]
    if (open.skill === "ataque") return [defense("AT")]
    if (open.skill === "bloqueio") return [defense("CO")]
    return [makeRow("passe", rival, "certo")]
  }

  function buildRow(skill: Skill, side: Side, result: string, previous: ObserveRecord | undefined) {
    const defenseType = previous?.skill === "bloqueio" ? "CO" : previous?.skill === "ataque" && previous.side !== side ? "AT" : "VL"
    const isDefense = skill === "defesa"
    return { match_id: match.id, collector: "action" as const, side, set_number: setNumber, skill, player_number: null, player_name: null, position: null, result: isDefense && result === "auto" ? defenseType : result, origin: null, destination: null, detail: isDefense ? defenseType : null }
  }

  // O levantamento pertence à equipe que acabou de passar ou defender, qualquer que seja a barra usada para lançá-lo:
  // passe do adversário + Levantamento na barra normal + ataque do adversário conta para o adversário, não para a equipe observada.
  function settingTeam(previous: ObserveRecord | undefined): Side {
    const open = previous && previous.result !== "ponto" && previous.result !== "erro" ? previous : undefined
    return open && setterFeeders.includes(open.skill) ? open.side : mySide
  }
  const settingSide = settingTeam(lastAction)

  async function record(skill: Skill, side: Side, result: string) {
    const previous = setActions.at(-1)
    const rows: NewRecord[] = []
    if (skill === "levantamento") {
      const owner = settingTeam(previous)
      const { position, player } = onCourtSetter(owner === "A" ? match.team_a : match.team_b)
      const gained = serveGainedBy(records, [...records, makeRow("levantamento", owner, result)] as ObserveRecord[], setNumber, initialServer)
      if (!(await save(makeRow("levantamento", owner, result, null, player ? { number: player.number, name: player.name } : null, player && position ? position : null)))) return
      if (gained) await rotate(gained, rotateTeamClockwise(gained === "A" ? match.team_a : match.team_b))
      return
    }
    if (skill === "ataque" && previous && previous.side === side && previous.result !== "erro" && previous.result !== "ponto" && setterFeeders.includes(previous.skill)) rows.push(setting(side))
    const chain = skill === "passe" ? volumeChain(previous, side, result) : null
    if (chain) rows.push(...chain)
    else if (skill === "passe" && side === rival && result === "certo") rows.push(...rivalPasseRows(previous))
    else rows.push(buildRow(skill, side, result, previous))
    const gained = serveGainedBy(records, [...records, ...rows] as ObserveRecord[], setNumber, initialServer)
    for (const row of rows) if (!(await save(row))) return
    if (gained) await rotate(gained, rotateTeamClockwise(gained === "A" ? match.team_a : match.team_b))
  }

  // O último registro do adversário só como "certo" pode ser trocado por ponto ou erro, sem apagar e refazer à mão.
  const convertible = lastAction && lastAction.side === rival && lastAction.result !== null && openResults.includes(lastAction.result) && (lastAction.skill === "defesa" || rivalSkills.some(([skill]) => skill === lastAction.skill)) ? lastAction : null
  const passiveTouch = convertible?.skill === "passe" || convertible?.skill === "defesa"

  async function recordRivalResult(result: string) {
    if (!convertible) { await record("adversario", rival, result); return }
    if (passiveTouch && result === "ponto") return
    const rest = records.filter(r => r.id !== convertible.id)
    const row = convertible.skill === "defesa" ? makeRow("defesa", rival, result, convertible.detail ?? convertible.result) : buildRow(convertible.skill, rival, result, setActions.at(-2))
    const gained = serveGainedBy(rest, [...rest, row], setNumber, initialServer)
    const ok = await onReplaceLast(row)
    if (ok && gained) await rotate(gained, rotateTeamClockwise(gained === "A" ? match.team_a : match.team_b))
  }

  return <div className="obs-action">
    <div className="obs-scoreboard" aria-label={`Set ${setNumber}`}><div className="obs-team-name blue">{match.team_a_name}</div><div className="obs-score" aria-label={`Pontos de ${match.team_a_name}`}>{score.A}</div><div className="obs-set">SET {setNumber}</div><div className="obs-score" aria-label={`Pontos de ${match.team_b_name}`}>{score.B}</div><div className="obs-team-name orange">{match.team_b_name}</div></div>
    <p className="muted text-sm">Modo simples: escolha o fundamento e o resultado da equipe observada. Não é preciso selecionar atletas. A quadra mostra o rodízio só como referência e gira sozinha quando o saque muda de equipe. Saque atual: {name(servingSide)}.</p>
    <div className="obs-action-court">{(["A", "B"] as const).map(side => {
      const t = side === "A" ? match.team_a : match.team_b
      const formation = effectiveFormation(t, servingSide === side)
      return <div key={side} className={`obs-court-half ${side === "B" ? "right" : ""}`} role="group" aria-label={`Formação de ${t.name}`}>
        {positions[side].map(pos => { const p = t.players.find(x => x.id === formation[pos].playerId); return <div key={pos} className="obs-player" style={{ cursor: "default" }} aria-label={`${t.name}, ${pos}, ${p ? `${p.number} ${p.name}` : "posição vazia"}`}><span className="obs-position">{pos}</span><span className={`obs-number ${side === "B" ? "away" : ""} ${p?.role === "libero" ? "libero" : ""}`}>{p?.number ?? "—"}</span>{p?.role === "levantador" && <span className="obs-setter">LEV</span>}<span className="obs-role">{p?.role === "libero" ? "LÍBERO" : p?.role ?? "VAZIA"}</span></div> })}
      </div>
    })}</div>
    <div className="obs-rotation">{(["A", "B"] as const).map(side => { const t = side === "A" ? match.team_a : match.team_b; return <div key={side} className="flex flex-wrap gap-2"><button type="button" className="button" disabled={busy} onClick={() => void rotate(side, rotateTeamClockwise(t))}>Girar {t.name}</button><button type="button" className="button" disabled={busy} onClick={() => setEditing({ side, team: t })}>Editar {t.name}</button></div> })}</div>
    {editing && <TeamEditor team={editing.team} title={`Editar ${editing.team.name}`} accent={editing.side === "A" ? "sky" : "orange"} onChange={patch => setEditing(current => current ? { ...current, team: { ...current.team, ...patch } } : null)} onClose={() => { void rotate(editing.side, editing.team); setEditing(null) }} />}
    <div className="flex flex-wrap items-center gap-4">
      <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">Equipe observada<select className="field w-auto" value={mySide} onChange={e => setMySide(e.target.value as Side)}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select></label>
      {!setActions.some(r => r.skill === "saque" || r.result === "ponto" || r.result === "erro") && <label className="flex flex-wrap items-center gap-2 text-sm">Equipe que começa sacando<select className="field w-auto" value={initialServer} onChange={e => onInitialServerChange(e.target.value as Side)}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select></label>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-current/20 p-3" role="group" aria-label="Correção do último registro">
      <p className="text-sm" aria-live="polite"><span className="muted">Último registro: </span><strong>{lastLabel}</strong></p>
      <button type="button" className="button flex items-center gap-2" disabled={busy || !lastAction} title="Remove o último registro deste set (erro de toque ou ponto devolvido pelo juiz)" onClick={() => void onUndo()}><Undo2 size={18} aria-hidden="true" />Desfazer último registro</button>
    </div>
    <div className="obs-action-rows">
      {choices.map(row => <div key={row.skill} className="obs-action-row"><div className="obs-action-label"><span><row.icon size={27} aria-hidden="true" /></span><strong>{row.label}</strong>{row.skill === "levantamento" && <small className="muted block text-xs" aria-live="polite">conta para {name(settingSide)}</small>}</div><div className="obs-action-results">{row.results.map(([value, label]) => <button type="button" key={value} className="obs-result" disabled={busy} onClick={() => void record(row.skill, mySide, value)}>{label}</button>)}</div></div>)}
      <div className="obs-action-row"><div className="obs-action-label"><span><Users size={27} aria-hidden="true" /></span><strong>Adversário ({name(rival)})</strong></div><div className="obs-action-results obs-rival-results">
        <div className="obs-rival-group" role="group" aria-label="Ação do adversário (registra como certo)">{rivalSkills.map(([skill, label]) => <button type="button" key={skill} className="obs-result" disabled={busy} onClick={() => void record(skill, rival, "certo")}>{label}</button>)}</div>
        <div className="obs-rival-group obs-rival-outcome" role="group" aria-label={convertible ? `Resultado: altera ${skillLabels[convertible.skill]} do adversário` : "Resultado do adversário"}>{rivalResults.map(([result, label]) => <button type="button" key={result} className={`obs-result obs-result-${result}`} disabled={busy || (passiveTouch && result === "ponto")} onClick={() => void recordRivalResult(result)}>{label}</button>)}</div>
      </div></div>
      <p className="muted text-xs">Adversário: toque em Saque, Ataque, Bloqueio ou Passe para registrar a ação. Em seguida, Ponto ou Erro altera esse mesmo registro. Passe depois do saque vale passe certo; depois de ataque ou bloqueio vira defesa de ataque ou cobertura; passe de uma equipe seguido de passe da outra (A depois de B ou B depois de A, nas duas barras) vira defesa de volume para quem respondeu e bola de graça no ataque de quem passou antes. Ataque depois de passe ou defesa da mesma equipe registra o levantamento do levantador em quadra. Levantamento lançado na barra normal logo depois de um passe ou defesa do adversário conta para o adversário, e o aviso ao lado de Levantamento mostra a equipe que vai receber o registro.</p>
    </div>
  </div>
}
