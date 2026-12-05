import type { TeamConfig } from "../video-scout/match"
import type { Posicao } from "../video-scout/types"
import type { ObserveRecord, Side } from "./data"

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

// Equipe que levanta a seguir: quem passou, defendeu ou bloqueou levanta; depois de saque ou ataque levanta o lado oposto.
// Sem jogada em andamento (início do set ou rally encerrado), levanta quem recebe o saque.
export function inferSetterSide(records: ServeRecord[], setNumber: number, servingSide: Side): Side {
  const opposite = (side: Side): Side => (side === "A" ? "B" : "A")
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
