import {
  type AttackOrigin,
  type AttackType,
  type Play,
  type SetPosition,
  attackTypeLabels,
  getAttackLines,
} from "@/lib/attack/volley-stats"
import { ZONE_COLUMNS, ZONE_ROWS } from "@/components/court/perspective-court"

export type ResultClass = "ponto" | "certo" | "rebote" | "erro" | "bloqueado"

export const resultClassMeta: Record<ResultClass, { label: string; plural: string; color: string }> = {
  ponto: { label: "Ponto", plural: "Pontos", color: "#22c55e" },
  certo: { label: "Certo", plural: "Certos", color: "#2f7bff" },
  rebote: { label: "Rebote", plural: "Rebotes", color: "#8b5cf6" },
  erro: { label: "Erro", plural: "Erros", color: "#ef4444" },
  bloqueado: { label: "Bloqueado", plural: "Bloqueados", color: "#c026d3" },
}

export const resultClassOrder: ResultClass[] = ["ponto", "certo", "rebote", "erro", "bloqueado"]

export function classifyResult(play: Play): ResultClass | null {
  if (play.attackType === "bloqueado") return "bloqueado"
  if (play.rebound) return "rebote"
  if (play.result === "ponto" || play.result === "certo" || play.result === "erro") return play.result
  return null
}

export interface ResultSummary {
  total: number
  counts: Record<ResultClass, number>
  percents: Record<ResultClass, number>
  /** Pontos + certos sobre o total de jogadas. */
  efficiency: number
}

export function summarizeResults(plays: Play[]): ResultSummary {
  const counts: Record<ResultClass, number> = { ponto: 0, certo: 0, rebote: 0, erro: 0, bloqueado: 0 }
  for (const play of plays) {
    const cls = classifyResult(play)
    if (cls) counts[cls]++
  }
  const total = plays.length
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
  const percents = Object.fromEntries(resultClassOrder.map((k) => [k, pct(counts[k])])) as Record<ResultClass, number>
  return { total, counts, percents, efficiency: pct(counts.ponto + counts.certo) }
}

const originToX: Record<AttackOrigin, number> = { P4: 180, P5: 180, P3: 100, P6: 100, P2: 20, P1: 20 }

export interface TeamCourtLine {
  attackType: string
  percentage: number
  color: string
  line: { startX: number; startY: number; endX: number; endY: number }
}

/** Uma seta por origem/destino/resultado, com percentual sobre o total de ataques exibidos. */
export function buildCourtLines(plays: Play[]): TeamCourtLine[] {
  const grouped = new Map<string, TeamCourtLine & { count: number }>()
  for (const play of plays) {
    const cls = classifyResult(play)
    if (!cls || !play.attackType) continue
    let line: TeamCourtLine["line"]
    if (play.origin && play.destination && ZONE_COLUMNS[play.destination] !== undefined) {
      line = {
        startX: originToX[play.origin],
        startY: 25,
        endX: 5 + 190 * ZONE_COLUMNS[play.destination],
        endY: 25 + 190 * ZONE_ROWS[play.destination],
      }
    } else if (play.position) {
      line = getAttackLines(play.position, play.attackType)
    } else {
      continue
    }
    const key = `${line.startX}|${Math.round(line.endX)}|${Math.round(line.endY)}|${cls}`
    const existing = grouped.get(key)
    if (existing) existing.count++
    else grouped.set(key, { attackType: play.attackType, color: resultClassMeta[cls].color, line, percentage: 0, count: 1 })
  }
  const total = plays.length
  return Array.from(grouped.values())
    .map(({ count, ...rest }) => ({ ...rest, percentage: total > 0 ? Math.round((count / total) * 100) : 0 }))
    .sort((a, b) => a.percentage - b.percentage)
}

export interface DirectionSlice {
  label: string
  count: number
  percentage: number
}

export function directionDistribution(plays: Play[]): DirectionSlice[] {
  const counts = new Map<string, number>()
  for (const play of plays) {
    const label = play.direction ?? (play.attackType && play.attackType !== "bloqueado" ? attackTypeLabels[play.attackType] : null)
    if (!label) continue
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  const total = Array.from(counts.values()).reduce((a, b) => a + b, 0)
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count, percentage: total > 0 ? Math.round((count / total) * 100) : 0 }))
    .sort((a, b) => b.count - a.count)
}

export function countByPosition(plays: Play[]): Record<SetPosition, number> {
  const counts: Record<SetPosition, number> = { ponta: 0, meio: 0, oposto: 0, pipe: 0, fundo1: 0, fundo5: 0, segunda: 0 }
  for (const play of plays) if (play.position) counts[play.position]++
  return counts
}

export function countByAttackType(plays: Play[]): Partial<Record<AttackType, number>> {
  const counts: Partial<Record<AttackType, number>> = {}
  for (const play of plays) if (play.attackType) counts[play.attackType] = (counts[play.attackType] ?? 0) + 1
  return counts
}
