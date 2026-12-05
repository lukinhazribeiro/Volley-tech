import type { ObserveRecord, Side, Skill } from "./data"
import { effectiveRecords, linkedBlockError } from "./scoring"
import type { SetLinePoint } from "./skill-dashboards"

export type RallyType = "K1" | "K2" | "K3" | "DIR"

export const rallyTypes = [
  { key: "K1", label: "K1 · Side-out", short: "K1", color: "#2494e8", hint: "Quem recebe o saque passa, levanta e ataca, e o rally se decide nesse primeiro ataque, sem defesa. Vale para as duas equipes." },
  { key: "K2", label: "K2 · Defesa e contra-ataque", short: "K2", color: "#ff8a00", hint: "Quem sacou defende o primeiro ataque, levanta e contra-ataca, e o rally se decide aí." },
  { key: "K3", label: "K3 · Transição", short: "K3", color: "#22c55e", hint: "O rally continua depois do contra-ataque do K2: novas defesas e ataques entre as equipes." },
  { key: "DIR", label: "Ponto direto", short: "DIR", color: "#a855f7", hint: "Rally sem ataque: ace, erro de saque, erro de passe ou erro do adversário." },
] as const

export type RallyStep = { id: string; side: Side; label: string }
export type Rally = {
  id: string
  set: number
  number: number
  server: Side | null
  receiver: Side | null
  winner: Side
  type: RallyType
  defenses: number
  attacks: number
  passGrade: string | null
  score: Record<Side, number>
  steps: RallyStep[]
}

const other = (side: Side): Side => (side === "A" ? "B" : "A")
const pct = (n: number, t: number) => (t ? Math.round((n / t) * 100) : 0)
const abbreviation: Record<Skill, string> = { saque: "SAQ", passe: "REC", ataque: "ATA", bloqueio: "BLO", defesa: "DEF", levantamento: "LEV", adversario: "ADV" }

function stepLabel(record: ObserveRecord) {
  const player = record.player_number != null ? ` #${record.player_number}` : ""
  const result = record.result ? ` ${record.result}` : ""
  return `${abbreviation[record.skill]}${player}${result}`
}

// Transições = quantas vezes a bola trocou de lado depois do primeiro ataque. Usa o maior valor entre defesas
// registradas e ataques extras, para o rally ser classificado mesmo quando uma das duas ações não foi marcada.
function countTransitions(attacks: number, defenses: number) {
  return Math.max(defenses, attacks > 0 ? attacks - 1 : 0)
}

function classify(attacks: number, transitions: number): RallyType {
  if (transitions >= 2) return "K3"
  if (transitions === 1) return "K2"
  return attacks > 0 ? "K1" : "DIR"
}

// Um rally termina no primeiro registro que gera ponto (ponto ou erro), respeitando o bloqueio ligado ao erro de ataque.
export function buildRallies(raw: ObserveRecord[]): Rally[] {
  const actions = effectiveRecords(raw).filter(r => r.collector === "action")
  const rallies: Rally[] = []
  const scores = new Map<number, Record<Side, number>>()
  const counters = new Map<number, number>()
  let current: ObserveRecord[] = []
  let currentSet = -1
  let lastWinner: Side | null = null

  for (let i = 0; i < actions.length; i++) {
    const action = actions[i]
    if (action.set_number !== currentSet) {
      currentSet = action.set_number
      current = []
      lastWinner = null
    }
    if (linkedBlockError(actions[i - 1], action)) continue
    current.push(action)
    const winner: Side | null = action.result === "ponto" ? action.side : action.result === "erro" ? other(action.side) : null
    if (!winner) continue

    const serve = current.find(r => r.skill === "saque")
    const firstPass = current.find(r => r.skill === "passe")
    const server: Side | null = serve?.side ?? (firstPass ? other(firstPass.side) : lastWinner)
    const receiver = server ? other(server) : null
    const attacks = current.filter(r => r.skill === "ataque").length
    const defenses = countTransitions(attacks, current.filter(r => r.skill === "defesa" && r.result !== "erro").length)
    const score = { ...(scores.get(currentSet) ?? { A: 0, B: 0 }) }
    score[winner]++
    scores.set(currentSet, score)
    const number = (counters.get(currentSet) ?? 0) + 1
    counters.set(currentSet, number)

    rallies.push({
      id: action.id,
      set: currentSet,
      number,
      server,
      receiver,
      winner,
      type: classify(attacks, defenses),
      defenses,
      attacks,
      passGrade: receiver ? current.find(r => r.skill === "passe" && r.side === receiver)?.result ?? null : null,
      score,
      steps: current.map(r => ({ id: r.id, side: r.side, label: stepLabel(r) })),
    })
    lastWinner = winner
    current = []
  }
  return rallies
}

export type RallyRow = {
  key: RallyType
  label: string
  short: string
  color: string
  hint: string
  count: number
  pct: number
  won: number
  lost: number
  efficiency: number
  receiving: { won: number; total: number }
  serving: { won: number; total: number }
}
export type RallyPassRow = { key: string; label: string; rallies: number; won: number; efficiency: number }

export type RallyData = {
  total: number
  won: number
  lost: number
  efficiency: number
  sideOut: { won: number; total: number; efficiency: number }
  breakPoint: { won: number; total: number; efficiency: number }
  longest: number
  rows: RallyRow[]
  passRows: RallyPassRow[]
  byDefenses: Array<{ position: string; count: number; pct: number }>
  bySet: SetLinePoint[]
  log: Rally[]
  insights: string[]
}

const passLabels: Array<[string, string]> = [["A", "Passe A"], ["B", "Passe B"], ["C", "Passe C"], ["erro", "Erro de recepção"]]

export function buildRallyData(raw: ObserveRecord[], side: Side, setNumber: string): RallyData {
  const everything = buildRallies(raw)
  const set = setNumber === "all" ? undefined : Number(setNumber)
  const rallies = everything.filter(r => set === undefined || r.set === set)
  const won = rallies.filter(r => r.winner === side).length

  const receiving = rallies.filter(r => r.receiver === side)
  const serving = rallies.filter(r => r.server === side)
  const sideOutWon = receiving.filter(r => r.winner === side).length
  const breakWon = serving.filter(r => r.winner === side).length

  const rows: RallyRow[] = rallyTypes.map(t => {
    const group = rallies.filter(r => r.type === t.key)
    const groupReceiving = group.filter(r => r.receiver === side)
    const groupServing = group.filter(r => r.server === side)
    const groupWon = group.filter(r => r.winner === side).length
    return {
      ...t,
      count: group.length,
      pct: pct(group.length, rallies.length),
      won: groupWon,
      lost: group.length - groupWon,
      efficiency: pct(groupWon, group.length),
      receiving: { won: groupReceiving.filter(r => r.winner === side).length, total: groupReceiving.length },
      serving: { won: groupServing.filter(r => r.winner === side).length, total: groupServing.length },
    }
  })

  const passRows: RallyPassRow[] = passLabels.map(([key, label]) => {
    const group = receiving.filter(r => r.passGrade === key)
    const groupWon = group.filter(r => r.winner === side).length
    return { key, label, rallies: group.length, won: groupWon, efficiency: pct(groupWon, group.length) }
  })

  const buckets = [0, 1, 2, 3]
  const byDefenses = buckets.map(n => {
    const count = rallies.filter(r => (n === 3 ? r.defenses >= 3 : r.defenses === n)).length
    return { position: n === 3 ? "3+" : String(n), count, pct: pct(count, rallies.length) }
  })

  const sets = Array.from(new Set(everything.map(r => r.set))).sort((a, b) => a - b)
  const bySet = sets.map(n => {
    const group = everything.filter(r => r.set === n)
    const point: SetLinePoint = { name: `Set ${n}` }
    for (const t of rallyTypes) point[t.key] = pct(group.filter(r => r.type === t.key).length, group.length)
    return point
  })

  const longest = rallies.reduce((max, r) => Math.max(max, r.defenses), 0)
  const k1 = rows[0]
  const k2 = rows[1]
  const k3 = rows[2]
  const insights: string[] = []
  if (rallies.length) {
    if (receiving.length) insights.push(`Side-out: ${sideOutWon} de ${receiving.length} rallies recebendo (${pct(sideOutWon, receiving.length)}%).`)
    if (serving.length) insights.push(`Break point: ${breakWon} de ${serving.length} rallies sacando (${pct(breakWon, serving.length)}%).`)
    if (k1.receiving.total) insights.push(`K1: ${k1.receiving.won} de ${k1.receiving.total} recepções suas viraram ponto no primeiro ataque.`)
    if (k1.serving.total) insights.push(`K1 do adversário: ${k1.serving.total - k1.serving.won} de ${k1.serving.total} saques seus foram convertidos pelo adversário no primeiro ataque.`)
    if (k2.serving.total) insights.push(`K2: ${k2.serving.won} de ${k2.serving.total} rallies sacando foram decididos na sua defesa e contra-ataque.`)
    if (k3.count) insights.push(`K3: ${k3.won} de ${k3.count} rallies com continuação após o contra-ataque foram vencidos (${k3.efficiency}%).`)
    else insights.push("Nenhum rally continuou depois do contra-ataque (K3) neste filtro.")
    const bestPass = passRows.filter(r => r.rallies > 0 && r.key !== "erro").sort((a, b) => b.efficiency - a.efficiency)[0]
    if (bestPass) insights.push(`Melhor side-out com ${bestPass.label.toLowerCase()}: ${bestPass.efficiency}% (${bestPass.won}/${bestPass.rallies}).`)
    if (longest > 0) insights.push(`Maior rally teve ${longest} defesa${longest === 1 ? "" : "s"}.`)
  }

  return {
    total: rallies.length,
    won,
    lost: rallies.length - won,
    efficiency: pct(won, rallies.length),
    sideOut: { won: sideOutWon, total: receiving.length, efficiency: pct(sideOutWon, receiving.length) },
    breakPoint: { won: breakWon, total: serving.length, efficiency: pct(breakWon, serving.length) },
    longest,
    rows,
    passRows,
    byDefenses,
    bySet,
    log: rallies,
    insights,
  }
}
