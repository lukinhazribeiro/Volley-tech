import type { Side } from "./data"

export const MIN_SETS = 2
export const MAX_SETS = 5

export type SetSettings = { set_limit: number; set_targets: number[] }
export type SetControl = SetSettings & { current_set: number; closed_sets: number[] }

export function defaultSetTargets(limit: number): number[] {
  return Array.from({ length: MAX_SETS }, (_, index) => (limit >= 3 && index === limit - 1 ? 15 : 25))
}

export function clampSetLimit(value: number): number {
  if (!Number.isFinite(value)) return MAX_SETS
  return Math.min(MAX_SETS, Math.max(MIN_SETS, Math.round(value)))
}

export function setTarget(targets: number[], setNumber: number): number {
  const target = targets[setNumber - 1]
  return Number.isInteger(target) && target > 0 ? target : 25
}

export function setWinner(score: Record<Side, number>, target: number): Side | null {
  const leader = Math.max(score.A, score.B)
  if (leader < target || Math.abs(score.A - score.B) < 2) return null
  return score.A > score.B ? "A" : "B"
}

export function closeSetChanges(match: SetControl, setNumber: number) {
  const closed_sets = Array.from(new Set([...match.closed_sets, setNumber])).sort((a, b) => a - b)
  return { closed_sets, current_set: Math.min(setNumber + 1, match.set_limit) }
}

export function reopenSetChanges(match: SetControl, setNumber: number) {
  return { closed_sets: match.closed_sets.filter(n => n !== setNumber), current_set: setNumber }
}

export function setsWon(closedSets: number[], scoreOf: (setNumber: number) => Record<Side, number>): Record<Side, number> {
  const won = { A: 0, B: 0 }
  for (const setNumber of closedSets) {
    const score = scoreOf(setNumber)
    if (score.A > score.B) won.A++
    else if (score.B > score.A) won.B++
  }
  return won
}
