import type { ObserveRecord, Side, Skill } from "./data"
import { pointEvents } from "./report"
import { effectiveRecords } from "./scoring"

export type TimelinePoint = { n: number; winner: Side; kind: "ponto" | "erro"; skill: Skill; diff: number }
export type Run = { side: Side; from: number; to: number; length: number }
export type SetTimeline = { set: number; points: TimelinePoint[]; diffs: number[]; runs: Run[]; score: Record<Side, number>; maxLead: Record<Side, number> }

export const MIN_RUN = 3

// Sequências de pontos seguidos de uma mesma equipe (controle do jogo). `from` e `to` são os números dos pontos, a partir de 1.
export function scoringRuns(winners: Side[], minLength = MIN_RUN): Run[] {
  const runs: Run[] = []
  let start = 0
  for (let i = 1; i <= winners.length; i++) {
    if (i < winners.length && winners[i] === winners[start]) continue
    if (i - start >= minLength) runs.push({ side: winners[start], from: start + 1, to: i, length: i - start })
    start = i
  }
  return runs
}

export function buildSetTimeline(records: ObserveRecord[], set: number): SetTimeline {
  const events = pointEvents(records).filter(event => event.set === set)
  const score: Record<Side, number> = { A: 0, B: 0 }
  const maxLead: Record<Side, number> = { A: 0, B: 0 }
  const diffs = [0]
  const points = events.map((event, index): TimelinePoint => {
    score[event.winner]++
    const diff = score.A - score.B
    diffs.push(diff)
    maxLead.A = Math.max(maxLead.A, diff)
    maxLead.B = Math.max(maxLead.B, -diff)
    return { n: index + 1, winner: event.winner, kind: event.kind, skill: event.skill, diff }
  })
  return { set, points, diffs, runs: scoringRuns(points.map(point => point.winner)), score: { ...score }, maxLead }
}

export function setsWithPoints(records: ObserveRecord[]): number[] {
  return Array.from(new Set(pointEvents(records).map(event => event.set))).sort((a, b) => a - b)
}

export type BlockSummary = { total: number; ponto: number; certo: number; erro: number; pointsFromBlock: number; share: number }

export function blockSummary(records: ObserveRecord[], side: Side, set?: number): BlockSummary {
  const blocks = effectiveRecords(records).filter(r => r.collector === "action" && r.skill === "bloqueio" && r.side === side && (set === undefined || r.set_number === set))
  const ponto = blocks.filter(r => r.result === "ponto").length
  const erro = blocks.filter(r => r.result === "erro").length
  const pointsFromBlock = pointEvents(records).filter(event => event.winner === side && event.kind === "ponto" && event.skill === "bloqueio" && (set === undefined || event.set === set)).length
  const totalPoints = pointEvents(records).filter(event => event.winner === side && (set === undefined || event.set === set)).length
  return { total: blocks.length, ponto, erro, certo: blocks.length - ponto - erro, pointsFromBlock, share: totalPoints ? Math.round((pointsFromBlock / totalPoints) * 100) : 0 }
}
