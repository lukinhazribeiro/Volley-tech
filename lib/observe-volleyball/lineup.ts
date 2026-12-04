import type { TeamConfig } from "../video-scout/match"
import type { Posicao } from "../video-scout/types"
import type { ObserveRecord, Side } from "./data"

export function currentServingSide(records: ObserveRecord[], setNumber: number, initial: Side): Side {
  let side = initial
  for (const record of records) {
    if (record.collector !== "action" || record.set_number !== setNumber) continue
    if (record.skill === "saque") side = record.side
    if (record.result === "ponto") side = record.side
    else if (record.result === "erro") side = record.side === "A" ? "B" : "A"
  }
  return side
}

export function onCourtSetter(team: TeamConfig) {
  const position = (Object.keys(team.formation) as Posicao[]).find(pos => team.players.some(player => player.id === team.formation[pos] && player.role === "levantador"))
  return { position, player: position ? team.players.find(player => player.id === team.formation[position]) : undefined }
}
