import type { ObserveRecord, Side } from "./data"
import { effectiveRecords } from "./scoring"

export const dashPositions = ["P1", "P2", "P3", "P4", "P5", "P6"] as const

export const settingKeys = [
  { key: "P", label: "Ponta", short: "P", color: "#2494e8" },
  { key: "M", label: "Meio", short: "M", color: "#ff8a00" },
  { key: "O", label: "Oposto", short: "O", color: "#22c55e" },
  { key: "F", label: "Fundo", short: "F", color: "#a855f7" },
  { key: "S", label: "Segunda", short: "S", color: "#facc15" },
] as const

export const defenseKeys = [
  { key: "AT", label: "Defesa de ataque", short: "AT", color: "#2494e8" },
  { key: "CO", label: "Cobertura", short: "CO", color: "#ff8a00" },
  { key: "VL", label: "Volume", short: "VL", color: "#22c55e" },
] as const

export type SetLinePoint = { name: string } & Record<string, number | string>
export type PositionRow = { position: string; count: number; pct: number }

const pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0)
const sortedSets = (rows: ObserveRecord[]) => Array.from(new Set(rows.map(r => r.set_number))).sort((a, b) => a - b)

function positionRows(rows: ObserveRecord[]): PositionRow[] {
  const total = rows.filter(r => r.position && (dashPositions as readonly string[]).includes(r.position)).length
  return dashPositions.map(position => {
    const count = rows.filter(r => r.position === position).length
    return { position, count, pct: pct(count, total) }
  })
}

function actionRecords(raw: ObserveRecord[]) {
  return effectiveRecords(raw).filter(r => r.collector === "action")
}

export type SettingRow = { key: string; label: string; short: string; color: string; count: number; pct: number; attacks: number; points: number; attackErrors: number; efficiency: number }

export type SettingData = {
  total: number
  errors: number
  rows: SettingRow[]
  totals: { attacks: number; points: number; attackErrors: number; efficiency: number }
  bySet: SetLinePoint[]
  byPosition: PositionRow[]
  insights: string[]
}

export function buildSetting(raw: ObserveRecord[], side: Side, setNumber: string): SettingData {
  const all = actionRecords(raw)
  const set = setNumber === "all" ? undefined : Number(setNumber)
  const keys: string[] = settingKeys.map(k => k.key)
  const mineAll = all.filter(r => r.side === side && r.skill === "levantamento")
  const mine = mineAll.filter(r => set === undefined || r.set_number === set)
  const valid = mine.filter(r => r.result !== null && keys.includes(r.result))

  const outcomeOf = new Map<string, ObserveRecord>()
  all.forEach((record, index) => {
    if (record.side !== side || record.skill !== "levantamento" || !record.result || !keys.includes(record.result)) return
    for (let j = index + 1; j < Math.min(all.length, index + 5); j++) {
      const next = all[j]
      if (next.set_number !== record.set_number) return
      if (next.side === side && next.skill === "levantamento") return
      if (next.side === side && next.skill === "ataque") { outcomeOf.set(record.id, next); return }
    }
  })

  const rows: SettingRow[] = settingKeys.map(k => {
    const group = valid.filter(r => r.result === k.key)
    const outcomes = group.map(r => outcomeOf.get(r.id)).filter((r): r is ObserveRecord => Boolean(r))
    const points = outcomes.filter(r => r.result === "ponto").length
    const attackErrors = outcomes.filter(r => r.result === "erro").length
    return { ...k, count: group.length, pct: pct(group.length, valid.length), attacks: outcomes.length, points, attackErrors, efficiency: pct(points, outcomes.length) }
  })
  const attacks = rows.reduce((s, r) => s + r.attacks, 0)
  const points = rows.reduce((s, r) => s + r.points, 0)
  const attackErrors = rows.reduce((s, r) => s + r.attackErrors, 0)
  const totals = { attacks, points, attackErrors, efficiency: pct(points, attacks) }

  const bySet = sortedSets(mineAll).map(n => {
    const group = mineAll.filter(r => r.set_number === n && r.result && keys.includes(r.result))
    const point: SetLinePoint = { name: `Set ${n}` }
    for (const k of settingKeys) point[k.key] = pct(group.filter(r => r.result === k.key).length, group.length)
    return point
  })

  const byPosition = positionRows(valid)
  const insights: string[] = []
  if (valid.length) {
    const top = [...rows].sort((a, b) => b.count - a.count)[0]
    insights.push(`${top.label} foi a principal opção de levantamento (${top.pct}%).`)
    const measured = rows.filter(r => r.attacks > 0).sort((a, b) => b.efficiency - a.efficiency)[0]
    if (measured) insights.push(`${measured.label} teve a melhor eficiência de ataque (${measured.efficiency}%).`)
    const opposite = rows.find(r => r.key === "O")
    if (opposite) insights.push(`Oposto recebeu ${opposite.pct}% dos levantamentos.`)
    const front = rows.filter(r => ["P", "M", "O"].includes(r.key)).reduce((s, r) => s + r.pct, 0)
    insights.push(`${front}% das bolas foram para a rede (ponta, meio e oposto).`)
    const busiest = [...byPosition].sort((a, b) => b.count - a.count)[0]
    if (busiest.count) insights.push(`Maior volume com o levantador em ${busiest.position} (${busiest.pct}%).`)
    if (attacks) insights.push(`Eficiência geral do levantamento: ${totals.efficiency}%.`)
    else insights.push("Associe ataques após os levantamentos para medir a eficiência.")
  }

  return { total: valid.length, errors: mine.filter(r => r.result === "erro").length, rows, totals, bySet, byPosition, insights }
}

export type DefenseRow = { key: string; label: string; short: string; color: string; count: number; pct: number; errors: number; efficiency: number }
export type DefenseAthlete = { id: string; name: string; total: number; AT: number; CO: number; VL: number; errors: number; efficiency: number }

export type DefenseData = {
  total: number
  errors: number
  positive: number
  efficiency: number
  rows: DefenseRow[]
  athletes: DefenseAthlete[]
  bySet: SetLinePoint[]
  byPosition: Array<PositionRow & { errors: number }>
  insights: string[]
}

const contextOf = (r: ObserveRecord) => {
  const value = r.detail ?? r.result
  return defenseKeys.some(k => k.key === value) ? value : null
}

export function buildDefense(raw: ObserveRecord[], side: Side, setNumber: string): DefenseData {
  const all = actionRecords(raw)
  const set = setNumber === "all" ? undefined : Number(setNumber)
  const mineAll = all.filter(r => r.side === side && r.skill === "defesa")
  const mine = mineAll.filter(r => set === undefined || r.set_number === set)
  const errors = mine.filter(r => r.result === "erro").length
  const positive = mine.length - errors

  const rows: DefenseRow[] = defenseKeys.map(k => {
    const group = mine.filter(r => contextOf(r) === k.key)
    const groupErrors = group.filter(r => r.result === "erro").length
    return { ...k, count: group.length, pct: pct(group.length, mine.length), errors: groupErrors, efficiency: pct(group.length - groupErrors, group.length) }
  })

  const athleteKeys = Array.from(new Set(mine.filter(r => r.player_number !== null).map(r => `${r.player_number}|${r.player_name ?? ""}`)))
  const athletes: DefenseAthlete[] = athleteKeys.map(key => {
    const [number, name] = key.split("|")
    const own = mine.filter(r => r.player_number === Number(number))
    const ownErrors = own.filter(r => r.result === "erro").length
    return { id: key, name: `#${number} ${name}`.trim(), total: own.length, AT: own.filter(r => contextOf(r) === "AT").length, CO: own.filter(r => contextOf(r) === "CO").length, VL: own.filter(r => contextOf(r) === "VL").length, errors: ownErrors, efficiency: pct(own.length - ownErrors, own.length) }
  }).sort((a, b) => b.total - a.total)

  const bySet = sortedSets(mineAll).map(n => {
    const group = mineAll.filter(r => r.set_number === n)
    const point: SetLinePoint = { name: `Set ${n}` }
    for (const k of defenseKeys) point[k.key] = pct(group.filter(r => contextOf(r) === k.key).length, group.length)
    return point
  })

  const byPosition = positionRows(mine).map(row => ({ ...row, errors: mine.filter(r => r.position === row.position && r.result === "erro").length }))

  const efficiency = pct(positive, mine.length)
  const insights: string[] = []
  if (mine.length) {
    const top = [...rows].sort((a, b) => b.count - a.count)[0]
    if (top.count) insights.push(`${top.label} foi o contexto mais frequente (${top.pct}%).`)
    insights.push(`${positive} de ${mine.length} defesas sem erro: aproveitamento de ${efficiency}%.`)
    const busiest = [...byPosition].sort((a, b) => b.count - a.count)[0]
    if (busiest.count) insights.push(`Posição ${busiest.position} concentrou ${busiest.pct}% das defesas.`)
    const leader = athletes[0]
    if (leader) insights.push(`${leader.name} lidera com ${leader.total} defesa${leader.total === 1 ? "" : "s"} (${leader.efficiency}% sem erro).`)
    const cover = rows.find(r => r.key === "CO")
    if (cover) insights.push(cover.count ? `Cobertura de ataque em ${cover.pct}% das defesas.` : "Nenhuma cobertura de ataque registrada neste filtro.")
    insights.push(errors ? `${errors} erro${errors === 1 ? "" : "s"} de defesa merece${errors === 1 ? "" : "m"} atenção.` : "Nenhum erro de defesa registrado.")
  }

  return { total: mine.length, errors, positive, efficiency, rows, athletes, bySet, byPosition, insights }
}
