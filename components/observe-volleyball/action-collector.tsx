"use client"

import { useState } from "react"
import type { TeamConfig } from "@/lib/video-scout/match"
import { rotateTeamClockwise } from "@/lib/video-scout/match"
import type { Posicao } from "@/lib/video-scout/types"
import type { NewRecord, ObserveMatch, Side, Skill } from "@/lib/observe-volleyball/data"

const positions: Posicao[] = ["P5", "P4", "P6", "P3", "P1", "P2"]
const choices: Array<{ skill: Skill; label: string; results: Array<[string, string]> }> = [
  { skill: "passe", label: "Passe", results: [["A", "A"], ["B", "B"], ["C", "C"], ["erro", "Erro"]] },
  { skill: "saque", label: "Saque", results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "ataque", label: "Ataque", results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "bloqueio", label: "Bloqueio", results: [["certo", "Certo"], ["ponto", "Ponto"], ["erro", "Erro"]] },
  { skill: "defesa", label: "Defesa", results: [["AT", "Ataque"], ["VL", "Volume"], ["CO", "Cobertura"], ["erro", "Erro"]] },
  { skill: "levantamento", label: "Levantamento", results: [["P", "Ponta"], ["M", "Meio"], ["O", "Oposto"], ["F", "Fundo"], ["S", "Segunda"], ["erro", "Erro"]] },
  { skill: "adversario", label: "Adversário", results: [["erro", "Erro"], ["ponto", "Ponto"]] },
]

type Props = { match: ObserveMatch; setNumber: number; save: (record: NewRecord) => Promise<boolean>; rotate: (side: Side, team: TeamConfig) => Promise<void>; busy: boolean }
export function ActionCollector({ match, setNumber, save, rotate, busy }: Props) {
  const [selection, setSelection] = useState<{ side: Side; position: Posicao } | null>(null)
  const [opponentSide, setOpponentSide] = useState<Side>("A")
  const team = selection?.side === "B" ? match.team_b : match.team_a
  const player = selection ? team.players.find(p => p.id === team.formation[selection.position]) : undefined
  async function record(skill: Skill, result: string) {
    if (skill !== "adversario" && (!selection || !player)) return
    const side = skill === "adversario" ? opponentSide : selection!.side
    const ok = await save({ match_id: match.id, collector: "action", side, set_number: setNumber, skill, player_number: skill === "adversario" ? null : player!.number, player_name: skill === "adversario" ? null : player!.name, position: skill === "adversario" ? null : selection!.position, result, origin: null, destination: null, detail: null })
    if (ok) setSelection(null)
  }
  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-bold uppercase tracking-wider text-[var(--obs-accent)]">Coletor 1</p><h2 className="text-2xl font-black italic">Ações do jogo</h2><p className="muted text-sm">Selecione a atleta na quadra e depois registre o fundamento e o resultado.</p></div><p className="rounded-lg border border-[var(--obs-border)] px-3 py-2 text-sm">{player && selection ? `${team.name} · #${player.number} ${player.name} · ${selection.position}` : "Nenhuma atleta selecionada"}</p></div>
    <div className="grid gap-3 md:grid-cols-2">
      {(["A", "B"] as const).map(side => {
        const t = side === "A" ? match.team_a : match.team_b
        return <section key={side} className="panel p-3"><div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-bold">{t.name}</h3><button type="button" className="button text-xs" disabled={busy} onClick={() => { setSelection(null); void rotate(side, rotateTeamClockwise(t)) }}>Girar formação</button></div><div className="court grid grid-cols-2 gap-0 p-1">{positions.map(pos => { const p = t.players.find(x => x.id === t.formation[pos]); const selected = selection?.side === side && selection.position === pos; return <button key={pos} type="button" disabled={!p || busy} onClick={() => setSelection({ side, position: pos })} aria-pressed={selected} className={`court-cell flex flex-col items-center justify-center p-2 ${selected ? "selected" : ""}`}><span className="text-xs font-bold">{pos}</span><span className="text-xl font-black">{p ? `#${p.number}` : "—"}</span><span className="text-xs font-semibold">{p?.name || "Vazia"}</span></button> })}</div></section>
      })}
    </div>
    <div className="panel flex flex-col gap-2 p-3 sm:p-4">{choices.map(row => <div key={row.skill} className="flex flex-col gap-2 border-b border-[var(--obs-border)] pb-3 last:border-0 sm:flex-row sm:items-center"><div className="w-36 font-black uppercase italic text-[var(--obs-accent)]">{row.label}</div>{row.skill === "adversario" && <select aria-label="Equipe adversária da ação" className="field sm:w-36" value={opponentSide} onChange={e => setOpponentSide(e.target.value as Side)}><option value="A">{match.team_a_name}</option><option value="B">{match.team_b_name}</option></select>}<div className="flex flex-1 flex-wrap gap-2">{row.results.map(([value, label]) => <button type="button" key={value} className="button flex-1 text-sm" disabled={busy || (row.skill !== "adversario" && !player)} onClick={() => void record(row.skill, value)}>{label}</button>)}</div></div>)}</div>
  </div>
}
