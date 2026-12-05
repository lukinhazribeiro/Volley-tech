import type { TeamConfig } from "../video-scout/match"
import type { Posicao } from "../video-scout/types"
import type { ObserveRecord, RecordFix, Side } from "./data"

type ServeRecord = Pick<ObserveRecord, "collector" | "set_number" | "skill" | "result" | "side">

export function currentServingSide(records: ServeRecord[], setNumber: number, initial: Side): Side {
  let side = initial
  for (const record of records) {
    if (record.collector !== "action" || record.set_number !== setNumber) continue
    if (record.skill === "saque") side = record.side
    if (record.result === "ponto") side = record.side
    else if (record.result === "erro") side = record.side === "A" ? "B" : "A"
  }
  return side
}

// Equipe que passou a ter o saque entre dois estados do set (a que deve rodar uma posição), ou null se o saque não mudou.
export function serveGainedBy(previous: ServeRecord[], next: ServeRecord[], setNumber: number, initial: Side): Side | null {
  const before = currentServingSide(previous, setNumber, initial)
  const after = currentServingSide(next, setNumber, initial)
  return before === after ? null : after
}

const SIDES: Side[] = ["A", "B"]
const opposite = (side: Side): Side => (side === "A" ? "B" : "A")

// Um rally termina no registro com ponto ou erro; o último grupo pode estar em andamento.
function rallyGroups<T extends { result: string | null }>(actions: T[]): T[][] {
  const groups: T[][] = []
  let open: T[] = []
  for (const action of actions) {
    open.push(action)
    if (action.result === "ponto" || action.result === "erro") { groups.push(open); open = [] }
  }
  if (open.length) groups.push(open)
  return groups
}

// Ataques menos levantamentos de cada equipe no rally: valor positivo = ataque que ficou sem levantamento registrado.
function settingBalance(group: Array<Pick<ObserveRecord, "skill" | "side">>): Record<Side, number> {
  const balance: Record<Side, number> = { A: 0, B: 0 }
  for (const record of group) {
    if (record.skill === "ataque") balance[record.side]++
    if (record.skill === "levantamento") balance[record.side]--
  }
  return balance
}

// O levantamento costuma ser lançado depois do ataque e da defesa do rival. O lado dono dele é o do ataque ainda sem levantamento no rally atual.
function pendingSettingSide(records: ServeRecord[], setNumber: number): Side | null {
  const group = rallyGroups(records.filter(record => record.collector === "action" && record.set_number === setNumber)).at(-1)
  if (!group) return null
  const balance = settingBalance(group)
  const owed = SIDES.filter(side => balance[side] > 0)
  if (!owed.length) return null
  return [...group].reverse().find(record => record.skill === "ataque" && owed.includes(record.side))?.side ?? null
}

// Equipe que levanta a seguir: o lado de um ataque ainda sem levantamento no rally; senão, quem passou, defendeu ou bloqueou levanta e depois de saque ou ataque levanta o lado oposto.
// Sem jogada em andamento (início do set ou rally encerrado), levanta quem recebe o saque.
export function inferSetterSide(records: ServeRecord[], setNumber: number, servingSide: Side): Side {
  const pending = pendingSettingSide(records, setNumber)
  if (pending) return pending
  const last = records.filter(record => record.collector === "action" && record.set_number === setNumber).at(-1)
  const rallyEnded = !last || last.result === "ponto" || last.result === "erro"
  if (rallyEnded) return opposite(servingSide)
  if (last.skill === "saque" || last.skill === "ataque") return opposite(last.side)
  if (last.skill === "passe" || last.skill === "defesa" || last.skill === "bloqueio" || last.skill === "levantamento") return last.side
  return opposite(servingSide)
}

export function onCourtSetter(team: TeamConfig) {
  const position = (Object.keys(team.formation) as Posicao[]).find(pos => team.players.some(player => player.id === team.formation[pos] && player.role === "levantador"))
  return { position, player: position ? team.players.find(player => player.id === team.formation[position]) : undefined }
}

// Sincronização: um levantamento que sobra numa equipe (mais levantamentos que ataques) enquanto o rival tem ataque sem levantamento
// foi lançado na equipe errada. Passa para a equipe do ataque, com o levantador dela em quadra.
export function reconcileSettings(records: ObserveRecord[], teams: { team_a: TeamConfig; team_b: TeamConfig }): { records: ObserveRecord[]; fixes: RecordFix[] } {
  const fixes = new Map<string, RecordFix>()
  const actions = records.filter(record => record.collector === "action")
  for (const setNumber of new Set(actions.map(record => record.set_number))) {
    for (const group of rallyGroups(actions.filter(record => record.set_number === setNumber))) {
      const balance = settingBalance(group)
      for (const wrong of SIDES) {
        const right = opposite(wrong)
        const quantity = Math.min(-balance[wrong], balance[right])
        if (quantity <= 0) continue
        const { position, player } = onCourtSetter(right === "A" ? teams.team_a : teams.team_b)
        if (!player || !position) continue
        const moved = group.filter(record => record.skill === "levantamento" && record.side === wrong).reverse().slice(0, quantity)
        for (const record of moved) fixes.set(record.id, { id: record.id, side: right, player_number: player.number, player_name: player.name, position })
      }
    }
  }
  if (!fixes.size) return { records, fixes: [] }
  return { records: records.map(record => { const fix = fixes.get(record.id); return fix ? { ...record, ...fix } : record }), fixes: [...fixes.values()] }
}
