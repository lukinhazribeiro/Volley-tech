import type { ObserveMatch, ObserveRecord } from "@/lib/observe-volleyball/data"
import { effectiveRecords, linkedBlockError } from "@/lib/observe-volleyball/scoring"
import { Panel } from "./analysis-panels"

export function ScoreProgression({ match, records, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; setNumber: string }) {
  const actions = effectiveRecords(records).filter(r => r.collector === "action")
  const sets = setNumber === "all" ? Array.from(new Set(actions.map(r => r.set_number))).sort((a, b) => a - b) : [Number(setNumber)]
  return <Panel title="Desenvolvimento dos sets"><p className="obs-caption">Cada marca representa um ponto; a sequência acompanha o placar das duas equipes.</p><div className="flex flex-col gap-4">{sets.map(set => {
    let a = 0; let b = 0
    const points = actions.flatMap((action, index) => {
      if (action.set_number !== set || linkedBlockError(actions[index - 1], action)) return []
      const side = action.result === "ponto" ? action.side : action.result === "erro" ? (action.side === "A" ? "B" : "A") : null
      if (!side) return []
      if (side === "A") a++; else b++
      return [{ id: action.id, side, score: `${a} × ${b}` }]
    })
    return <div key={set}><h4 className="font-bold">Set {set} · {a} × {b}</h4><div className="flex flex-wrap gap-1" aria-label={`Sequência de pontos do set ${set}`}>{points.map(point => <span key={point.id} className={`button text-xs ${point.side === "B" ? "primary" : ""}`} title={`${point.side === "A" ? match.team_a_name : match.team_b_name}: ${point.score}`} aria-label={`${point.side === "A" ? match.team_a_name : match.team_b_name}: ${point.score}`}>{point.score}</span>)}</div>{!points.length && <p className="obs-empty">Nenhum ponto registrado.</p>}</div>
  })}{!sets.length && <p className="obs-empty">Nenhum ponto registrado.</p>}</div></Panel>
}
