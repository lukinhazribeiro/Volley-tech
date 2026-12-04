import type { ObserveRecord, Side } from "./data"

export function linkedBlockError(previous: ObserveRecord | undefined, current: ObserveRecord): boolean {
  return Boolean(previous && previous.match_id === current.match_id && previous.set_number === current.set_number && previous.collector === "action" && current.collector === "action" && previous.skill === "ataque" && previous.result === "erro" && current.skill === "bloqueio" && current.result === "ponto" && previous.side !== current.side)
}

export function matchScore(records: ObserveRecord[], setNumber?: number): Record<Side, number> {
  const actions = records.filter(r => r.collector === "action")
  const score = { A: 0, B: 0 }
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]
    if (setNumber !== undefined && action.set_number !== setNumber) continue
    if (linkedBlockError(actions[i - 1], action)) continue
    if (action.result === "ponto") score[action.side]++
    else if (action.result === "erro") score[action.side === "A" ? "B" : "A"]++
  }
  return score
}
