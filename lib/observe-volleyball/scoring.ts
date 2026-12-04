import type { ObserveRecord, Side } from "./data"

export function linkedBlockError(previous: ObserveRecord | undefined, current: ObserveRecord): boolean {
  return Boolean(previous && previous.match_id === current.match_id && previous.set_number === current.set_number && previous.collector === "action" && current.collector === "action" && previous.skill === "ataque" && (previous.result === "erro" || previous.result === "certo") && current.skill === "bloqueio" && current.result === "ponto" && previous.side !== current.side)
}

export function effectiveRecords(records: ObserveRecord[]): ObserveRecord[] {
  const blockedIds = new Set<string>()
  let previous: ObserveRecord | undefined
  for (const record of records) {
    if (record.collector !== "action") continue
    if (linkedBlockError(previous, record) && previous?.result === "certo") blockedIds.add(previous.id)
    previous = record
  }
  return records.map(record => blockedIds.has(record.id) ? { ...record, result: "erro" } : record)
}

export type ScoreAdjustments = Record<string, Record<Side, number>>

export function matchScore(records: ObserveRecord[], setNumber?: number, adjustments?: ScoreAdjustments | null): Record<Side, number> {
  const actions = effectiveRecords(records).filter(r => r.collector === "action")
  const score = { A: 0, B: 0 }
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]
    if (setNumber !== undefined && action.set_number !== setNumber) continue
    if (linkedBlockError(actions[i - 1], action)) continue
    if (action.result === "ponto") score[action.side]++
    else if (action.result === "erro") score[action.side === "A" ? "B" : "A"]++
  }
  if (!adjustments) return score
  const adjusted = setNumber === undefined ? Object.values(adjustments) : [adjustments[String(setNumber)]]
  return adjusted.reduce((total, delta) => ({ A: Math.max(0, total.A + (delta?.A ?? 0)), B: Math.max(0, total.B + (delta?.B ?? 0)) }), score)
}

export type ScorePoint = { n: number; A: number; B: number; side: Side | null }

// Placar após cada ponto do set, começando em 0 × 0 (n = 0).
export function pointSequence(records: ObserveRecord[], setNumber: number): ScorePoint[] {
  const actions = effectiveRecords(records).filter(r => r.collector === "action")
  const points: ScorePoint[] = [{ n: 0, A: 0, B: 0, side: null }]
  let A = 0
  let B = 0
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]
    if (action.set_number !== setNumber || linkedBlockError(actions[i - 1], action)) continue
    const side: Side | null = action.result === "ponto" ? action.side : action.result === "erro" ? (action.side === "A" ? "B" : "A") : null
    if (!side) continue
    if (side === "A") A++
    else B++
    points.push({ n: points.length, A, B, side })
  }
  return points
}

// Ajuste manual: guarda só a diferença entre o placar desejado e o calculado pelos registros, sem alterar estatísticas.
export function adjustmentFor(records: ObserveRecord[], setNumber: number, desired: Record<Side, number>): Record<Side, number> {
  const base = matchScore(records, setNumber)
  return { A: desired.A - base.A, B: desired.B - base.B }
}
