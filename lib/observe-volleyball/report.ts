import type { ObserveMatch, ObserveRecord, Side, Skill } from "./data"
import type { TeamConfig } from "@/lib/video-scout/match"
import { computeTGP } from "@/lib/tgp"
import { attackDirection } from "./attack-directions"
import { attackDefenseLinks } from "./attack-defense"
import { buildRallyData, type RallyData } from "./rally-analysis"
import { buildDefense, type DefenseData } from "./skill-dashboards"
import { playerStats } from "./player-stats"
import { effectiveRecords, linkedBlockError, matchScore } from "./scoring"

export const chartColors = ["#0a2347", "#ff6a13", "#1f7cf2", "#f5b841", "#8aa0c0", "#22a06b", "#c2410c"]

export function matchDuration(match: ObserveMatch) {
  if (!match.finished_at) return "em andamento"
  const minutes = Math.max(0, Math.round((new Date(match.finished_at).getTime() - new Date(match.created_at).getTime()) / 60000))
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}min` : `${minutes}min`
}

export const athleteSheetGroups = [
  { label: "Passe", columns: ["A", "B", "C", "E"] },
  { label: "Saque", columns: ["C", "P", "E"] },
  { label: "Ataque", columns: ["C", "P", "E"] },
  { label: "Bloqueio", columns: ["C", "P", "E"] },
  { label: "Defesa", columns: ["AT", "CO", "VL", "E"] },
  { label: "Levantamento", columns: ["P", "M", "O", "F", "S", "E"] },
  { label: "Indicadores", columns: ["TG", "TP", "TE", "TGP"] },
]

export const athleteSheetLegend = "TP: ações positivas; TE: erros, incluindo passe C; TG: pontos de saque, ataque e bloqueio. TGP segue a fórmula dos outros scouts. Defesa: AT, CO e VL indicam o contexto, inclusive quando houve erro."

export type AthleteSheetData = {
  rows: Array<{ id: string; name: string; values: number[]; tgp: string }>
  totals: number[]
  totalTgp: string
}

export function buildAthleteSheet(team: TeamConfig, actions: ObserveRecord[]): AthleteSheetData {
  const tgp = (v: number[]) => `${computeTGP({ tg: v[23], tp: v[24], te: v[25] })}%`
  const rows = team.players.map(player => {
    const { skills, passes, defenses, settings, tg, tp, te } = playerStats(actions, player.number)
    const values = [passes.A, passes.B, passes.C, passes.erro, skills.saque.certo, skills.saque.ponto, skills.saque.erro, skills.ataque.certo, skills.ataque.ponto, skills.ataque.erro, skills.bloqueio.certo, skills.bloqueio.ponto, skills.bloqueio.erro, defenses.AT, defenses.CO, defenses.VL, skills.defesa.erro, settings.P, settings.M, settings.O, settings.F, settings.S, skills.levantamento.erro, tg, tp, te]
    return { id: player.id, name: `#${player.number} ${player.name}`, values, tgp: tgp(values) }
  })
  const totals = rows.reduce((acc, row) => acc.map((n, i) => n + row.values[i]), Array.from({ length: 26 }, () => 0))
  return { rows, totals, totalTgp: tgp(totals) }
}

export type PlayerSkill = Exclude<Skill, "adversario">
export const playerSkills: PlayerSkill[] = ["passe", "saque", "ataque", "bloqueio", "defesa", "levantamento"]

export const skillNames: Record<Skill, string> = {
  passe: "Passe", saque: "Saque", ataque: "Ataque", bloqueio: "Bloqueio", defesa: "Defesa", levantamento: "Levantamento", adversario: "Outros",
}
export const resultLabels: Record<string, string> = {
  A: "A", B: "B", C: "C", certo: "Certo", ponto: "Ponto", erro: "Erro",
  AT: "AT (ataque)", CO: "CO (cobertura)", VL: "VL (volume)",
  P: "Ponta (4)", M: "Meio (3)", O: "Oposto (2)", F: "Fundo (6)", S: "Segunda (1)",
}
const resultKeys: Record<PlayerSkill, string[]> = {
  passe: ["A", "B", "C", "certo", "erro"],
  saque: ["ponto", "certo", "erro"],
  ataque: ["ponto", "certo", "erro"],
  bloqueio: ["ponto", "certo", "erro"],
  defesa: ["AT", "CO", "VL", "erro"],
  levantamento: ["P", "M", "O", "F", "S", "certo", "erro"],
}

export type Row = { key: string; label: string; count: number; pct: number }
export type Gauge = { label: string; pct: number; detail: string }
export type Outcome = { ponto: number; certo: number; erro: number; total: number; efficiency: number }
export type SkillBlock = { types: Row[]; origins: Row[]; zones: Record<number, number>; zoneTotal: number; outcome: Outcome }
export type DefenseBlock = {
  data: DefenseData
  types: Row[]
  origins: Row[]
  zones: Record<number, number>
  zoneTotal: number
  outcome: Outcome
  // Ataques certos do adversário que a nossa equipe defendeu (o ataque continua certo, com defesa certa ou errada).
  vsAttack: { total: number; certa: number; errada: number }
}
export type Report = {
  defense: DefenseBlock
  rally: RallyData
  gauges: Gauge[]
  opponentPoints: { total: number; rows: Row[] }
  setting: { rows: Row[]; errors: number; total: number; byKey: Record<string, number> }
  fundamentals: Array<{ skill: PlayerSkill; total: number; rows: Row[] }>
  serve: SkillBlock
  attack: SkillBlock
  evolution: Array<{ set: number; team: number; opponent: number }>
  errors: { total: number; rows: Row[] }
  points: { total: number; rows: Row[] }
  setScores: Array<{ set: number; team: number; opponent: number }>
  sets: number[]
  score: Record<Side, number>
}

const pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0)
const isError = (r: ObserveRecord) => r.result === "erro" || (r.skill === "passe" && r.result === "C")
const other = (side: Side): Side => (side === "A" ? "B" : "A")

function makeRows(entries: Array<[string, string, number]>, total: number): Row[] {
  return entries.map(([key, label, count]) => ({ key, label, count, pct: pct(count, total) }))
}

export type PointEvent = { winner: Side; kind: "ponto" | "erro"; skill: Skill; set: number }

// Espelha matchScore: cada ponto do placar com a ação que o originou.
export function pointEvents(raw: ObserveRecord[]): PointEvent[] {
  const actions = effectiveRecords(raw).filter(r => r.collector === "action")
  const events: PointEvent[] = []
  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]
    if (linkedBlockError(actions[i - 1], action)) continue
    if (action.result === "ponto") events.push({ winner: action.side, kind: "ponto", skill: action.skill, set: action.set_number })
    else if (action.result === "erro") events.push({ winner: other(action.side), kind: "erro", skill: action.skill, set: action.set_number })
  }
  return events
}

const attackGroup = (origin: string | null) =>
  origin === "P4" || origin === "P5" || origin === "P4/P5" ? "P4/P5"
  : origin === "P3" || origin === "P6" || origin === "P3/P6" ? "P3/P6"
  : origin === "P2" || origin === "P1" || origin === "P2/P1" ? "P2/P1"
  : null

function skillBlock(skill: "saque" | "ataque", spatial: ObserveRecord[], actions: ObserveRecord[]): SkillBlock {
  const rows = spatial.filter(r => r.skill === skill)
  const own = actions.filter(r => r.skill === skill)
  const details = rows.map(r => (skill === "ataque" ? attackDirection(r.origin, r.destination) ?? "Não classificado" : r.detail ?? "Não informado"))
  const typeKeys = Array.from(new Set(details)).sort((a, b) => details.filter(d => d === b).length - details.filter(d => d === a).length)
  const types = makeRows(typeKeys.map(key => [key, key, details.filter(d => d === key).length]), rows.length)

  const originOf = (r: ObserveRecord) => (skill === "ataque" ? attackGroup(r.origin) : r.origin)
  const baseOrigins = skill === "ataque" ? ["P4/P5", "P3/P6", "P2/P1"] : ["P5", "P6", "P1"]
  const extraOrigins = Array.from(new Set(rows.map(originOf).filter((o): o is string => Boolean(o) && !baseOrigins.includes(o as string))))
  const origins = makeRows([...baseOrigins, ...extraOrigins].map(key => [key, key.replace("/", " / "), rows.filter(r => originOf(r) === key).length]), rows.length)

  const zones: Record<number, number> = {}
  for (const r of rows) if (r.destination !== null) zones[r.destination] = (zones[r.destination] ?? 0) + 1
  const zoneTotal = Object.values(zones).reduce((sum, n) => sum + n, 0)

  const ponto = own.filter(r => r.result === "ponto").length
  const erro = own.filter(r => r.result === "erro").length
  const certo = own.length - ponto - erro
  return { types, origins, zones, zoneTotal, outcome: { ponto, certo, erro, total: own.length, efficiency: pct(own.length - erro, own.length) } }
}

export function buildReport(match: ObserveMatch, raw: ObserveRecord[], side: Side, setNumber: string): Report {
  const opp = other(side)
  const set = setNumber === "all" ? undefined : Number(setNumber)
  const all = effectiveRecords(raw)
  const inSet = (r: ObserveRecord) => set === undefined || r.set_number === set
  const actions = all.filter(r => r.collector === "action" && inSet(r))
  const playerActions = (s: Side, rows = actions) => rows.filter(r => r.side === s && r.skill !== "adversario")
  const mine = playerActions(side)
  const events = pointEvents(raw).filter(e => set === undefined || e.set === set)
  const score = matchScore(raw, set, match.score_adjustments)

  const tally = (rows: ObserveRecord[]) => ({ total: rows.length, positive: rows.length - rows.filter(isError).length })
  const overall = tally(mine)
  const offense = tally(mine.filter(r => r.skill === "ataque" || r.skill === "saque"))
  const defense = tally(mine.filter(r => r.skill === "passe" || r.skill === "defesa" || r.skill === "bloqueio"))
  const rate = (t: { total: number; positive: number }) => pct(t.positive, t.total)
  const parts = [offense, defense].filter(t => t.total > 0)
  const general = parts.length ? Math.round(parts.reduce((sum, t) => sum + rate(t), 0) / parts.length) : 0
  const gauges: Gauge[] = [
    { label: "Aproveitamento de ações", pct: rate(overall), detail: `${overall.positive} / ${overall.total}` },
    { label: "Eficiência ofensiva", pct: rate(offense), detail: `${offense.positive} / ${offense.total}` },
    { label: "Eficiência defensiva", pct: rate(defense), detail: `${defense.positive} / ${defense.total}` },
    { label: "Eficiência geral", pct: general, detail: "média ofensiva e defensiva" },
  ]

  const oppPositive = events.filter(e => e.winner === opp && e.kind === "ponto").length
  const ourErrors = events.filter(e => e.winner === opp && e.kind === "erro").length
  const oppManual = score[opp] - oppPositive - ourErrors
  const oppRows: Array<[string, string, number]> = [["positive", "Pontos do adversário (ações positivas dele)", oppPositive], ["errors", "Erros da nossa equipe (pontos para o adversário)", ourErrors]]
  if (oppManual !== 0) oppRows.push(["manual", "Ajuste manual do placar", oppManual])

  const settingActions = mine.filter(r => r.skill === "levantamento")
  const settingKeys = ["P", "M", "O", "F", "S"]
  const byKey: Record<string, number> = {}
  for (const key of settingKeys) byKey[key] = settingActions.filter(r => r.result === key).length
  const settingTotal = settingKeys.reduce((sum, key) => sum + byKey[key], 0)

  const fundamentals = playerSkills.map(skill => {
    const rows = mine.filter(r => r.skill === skill)
    return { skill, total: rows.length, rows: makeRows(resultKeys[skill].map(key => [key, resultLabels[key] ?? key, rows.filter(r => r.result === key).length]), rows.length) }
  })

  const spatial = all.filter(r => r.collector === "spatial" && r.side === side && inSet(r))

  const sets = Array.from({ length: match.set_limit }, (_, i) => i + 1).filter(n => all.some(r => r.collector === "action" && r.set_number === n))
  const setRate = (n: number, s: Side) => {
    const rows = all.filter(r => r.collector === "action" && r.set_number === n && r.side === s && r.skill !== "adversario")
    return pct(rows.length - rows.filter(isError).length, rows.length)
  }

  const errorRows = playerSkills.map((skill): [string, string, number] => [skill, skillNames[skill], mine.filter(r => r.skill === skill && isError(r)).length])
  const otherErrors = actions.filter(r => r.side === side && r.skill === "adversario" && r.result === "erro").length
  errorRows.push(["adversario", "Outros", otherErrors])
  const errorTotal = errorRows.reduce((sum, [, , n]) => sum + n, 0)

  const mineEvents = events.filter(e => e.winner === side)
  const pointRows: Array<[string, string, number]> = [
    ["ataque", "Ataque", mineEvents.filter(e => e.kind === "ponto" && e.skill === "ataque").length],
    ["bloqueio", "Bloqueio", mineEvents.filter(e => e.kind === "ponto" && e.skill === "bloqueio").length],
    ["saque", "Saque", mineEvents.filter(e => e.kind === "ponto" && e.skill === "saque").length],
    ["adversario", "Erro do adversário", mineEvents.filter(e => e.kind === "erro").length],
    ["outros", "Outros", mineEvents.filter(e => e.kind === "ponto" && !["ataque", "bloqueio", "saque"].includes(e.skill)).length],
  ]
  const pointsManual = score[side] - mineEvents.length
  if (pointsManual !== 0) pointRows.push(["manual", "Ajuste manual do placar", pointsManual])

  const defenseData = buildDefense(raw, side, setNumber)
  const defenseSpatial = spatial.filter(r => r.skill === "defesa")
  const baseDefenseOrigins = ["P1", "P2", "P3", "P4", "P5", "P6"]
  const extraDefenseOrigins = Array.from(new Set(defenseSpatial.map(r => r.origin).filter((o): o is string => Boolean(o) && !baseDefenseOrigins.includes(o as string))))
  const defenseZones: Record<number, number> = {}
  for (const r of defenseSpatial) if (r.destination !== null) defenseZones[r.destination] = (defenseZones[r.destination] ?? 0) + 1
  const defenseLinks = (set === undefined ? sets : [set]).flatMap(n => attackDefenseLinks(raw, opp, n)).filter(link => link.defense)

  return {
    defense: {
      data: defenseData,
      types: defenseData.rows.map(r => ({ key: r.key, label: `${r.short} · ${r.label}`, count: r.count, pct: r.pct })),
      origins: makeRows([...baseDefenseOrigins, ...extraDefenseOrigins].map(key => [key, key, defenseSpatial.filter(r => r.origin === key).length]), defenseSpatial.length),
      zones: defenseZones,
      zoneTotal: Object.values(defenseZones).reduce((sum, n) => sum + n, 0),
      outcome: { ponto: defenseData.positive, certo: 0, erro: defenseData.errors, total: defenseData.total, efficiency: defenseData.efficiency },
      vsAttack: { total: defenseLinks.length, certa: defenseLinks.filter(l => l.defenseOutcome === "certa").length, errada: defenseLinks.filter(l => l.defenseOutcome === "errada").length },
    },
    rally: buildRallyData(raw, side, setNumber),
    gauges,
    opponentPoints: { total: score[opp], rows: makeRows(oppRows, score[opp]) },
    setting: { rows: makeRows(settingKeys.map(key => [key, resultLabels[key], byKey[key]]), settingTotal), errors: settingActions.filter(r => r.result === "erro").length, total: settingTotal, byKey },
    fundamentals,
    serve: skillBlock("saque", spatial, mine),
    attack: skillBlock("ataque", spatial, mine),
    evolution: sets.map(n => ({ set: n, team: setRate(n, side), opponent: setRate(n, opp) })),
    errors: { total: errorTotal, rows: makeRows(errorRows, errorTotal) },
    points: { total: score[side], rows: makeRows(pointRows, score[side]) },
    setScores: sets.map(n => { const s = matchScore(raw, n, match.score_adjustments); return { set: n, team: s[side], opponent: s[opp] } }),
    sets,
    score,
  }
}
