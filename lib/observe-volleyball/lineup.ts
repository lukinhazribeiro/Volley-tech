import type { TeamConfig } from "../video-scout/match"
import type { Posicao } from "../video-scout/types"
import type { ObserveRecord, RecordFix, Side } from "./data"

type ServeRecord = Pick<ObserveRecord, "collector" | "set_number" | "skill" | "result" | "side"> & { detail?: string | null }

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
// Bola de graça (BG) é um ataque sem levantamento por definição e não entra na conta.
function settingBalance(group: Array<Pick<ObserveRecord, "skill" | "side"> & { detail?: string | null }>): Record<Side, number> {
  const balance: Record<Side, number> = { A: 0, B: 0 }
  for (const record of group) {
    if (record.skill === "ataque" && record.detail !== "BG") balance[record.side]++
    if (record.skill === "levantamento") balance[record.side]--
  }
  return balance
}

// Regra do levantamento: ele pertence à equipe que passou (ou defendeu) e depois atacou. O passe ou a defesa selecionados definem a equipe;
// passe e ataque da equipe A são levantamento da A, defesa e ataque da equipe B são levantamento da B.
// Equipe que levanta a seguir: depois de passe, defesa, bloqueio ou levantamento, é a mesma equipe da última ação.
// Depois de um ataque ainda sem levantamento, o lançamento tardio é do próprio atacante; depois de saque ou de ataque já levantado, é a equipe oposta.
// Sem jogada em andamento (início do set ou rally encerrado), levanta quem recebe o saque.
export function inferSetterSide(records: ServeRecord[], setNumber: number, servingSide: Side): Side {
  const actions = records.filter(record => record.collector === "action" && record.set_number === setNumber)
  const last = actions.at(-1)
  const rallyEnded = !last || last.result === "ponto" || last.result === "erro"
  if (rallyEnded) return opposite(servingSide)
  if (last.skill === "ataque") {
    const group = rallyGroups(actions).at(-1) ?? []
    return settingBalance(group)[last.side] > 0 ? last.side : opposite(last.side)
  }
  if (last.skill === "saque") return opposite(last.side)
  if (last.skill === "passe" || last.skill === "defesa" || last.skill === "bloqueio" || last.skill === "levantamento") return last.side
  return opposite(servingSide)
}

type SettingContext = Pick<ObserveRecord, "skill" | "side">

// Equipe correta de um levantamento pelo vizinho no rally: logo depois de passe ou defesa, é a equipe de quem passou ou defendeu;
// sem passe ou defesa antes, é a equipe do ataque que vem logo em seguida. Retorna null quando não há como contradizer o lado registrado.
function contextualSettingSide(group: SettingContext[], index: number): Side | null {
  const before = group[index - 1]
  if (before && (before.skill === "passe" || before.skill === "defesa")) return before.side
  const after = group[index + 1]
  if (after && after.skill === "ataque" && !(before && before.skill === "ataque" && before.side === group[index].side)) return after.side
  return null
}

export function onCourtSetter(team: TeamConfig) {
  const position = (Object.keys(team.formation) as Posicao[]).find(pos => team.players.some(player => player.id === team.formation[pos] && player.role === "levantador"))
  return { position, player: position ? team.players.find(player => player.id === team.formation[position]) : undefined }
}

// Sincronização em duas etapas, sempre pela regra "o levantamento é da equipe que passou/defendeu e atacou":
// 1) um levantamento colado a um passe ou defesa de outra equipe, ou a um ataque de outra equipe, passa para essa equipe;
// 2) um levantamento que sobra numa equipe (mais levantamentos que ataques) enquanto o rival tem ataque sem levantamento
//    foi lançado na equipe errada e passa para a equipe do ataque.
// Em ambos os casos o levantador em quadra da equipe correta assume o registro.
export function reconcileSettings(records: ObserveRecord[], teams: { team_a: TeamConfig; team_b: TeamConfig }): { records: ObserveRecord[]; fixes: RecordFix[] } {
  const fixes = new Map<string, RecordFix>()
  const moveTo = (record: Pick<ObserveRecord, "id">, side: Side) => {
    const { position, player } = onCourtSetter(side === "A" ? teams.team_a : teams.team_b)
    // Modo simples não escolhe atleta: sem levantador em quadra, a equipe é corrigida e o registro fica sem atleta.
    fixes.set(record.id, { id: record.id, side, player_number: player?.number ?? null, player_name: player?.name ?? null, position: player && position ? position : null })
    return true
  }
  const actions = records.filter(record => record.collector === "action")
  for (const setNumber of new Set(actions.map(record => record.set_number))) {
    for (const rally of rallyGroups(actions.filter(record => record.set_number === setNumber))) {
      const group = rally.map((record, index) => {
        if (record.skill !== "levantamento") return record
        const side = contextualSettingSide(rally, index)
        return side && side !== record.side && moveTo(record, side) ? { ...record, side } : record
      })
      const balance = settingBalance(group)
      for (const wrong of SIDES) {
        const right = opposite(wrong)
        const quantity = Math.min(-balance[wrong], balance[right])
        if (quantity <= 0) continue
        const moved = group.filter(record => record.skill === "levantamento" && record.side === wrong).reverse().slice(0, quantity)
        for (const record of moved) moveTo(record, right)
      }
    }
  }
  if (!fixes.size) return { records, fixes: [] }
  return { records: records.map(record => { const fix = fixes.get(record.id); return fix ? { ...record, ...fix } : record }), fixes: [...fixes.values()] }
}
