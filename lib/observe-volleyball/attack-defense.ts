import type { ObserveRecord, Side } from "./data"
import { effectiveRecords } from "./scoring"

export type AttackDefenseLink = {
  attack: ObserveRecord
  trajectory: ObserveRecord | null
  defense: ObserveRecord | null
  // A defesa herda a trajetória do ataque: de onde a bola veio (origem do ataque) e a zona onde foi defendida (destino do ataque).
  ballFrom: string | null
  defenseZone: number | null
  // O resultado do ataque nunca depende da defesa: ataque "certo" segue "certo" com defesa certa ou errada.
  defenseOutcome: "certa" | "errada" | null
}

// Para cada ataque "certo" da equipe no set, associa a defesa adversária que veio logo depois e a trajetória
// (origem e destino) registrada no Coletor 2, quando já existir.
export function attackDefenseLinks(raw: ObserveRecord[], side: Side, setNumber: number): AttackDefenseLink[] {
  const records = effectiveRecords(raw)
  const actions = records.filter(r => r.collector === "action" && r.set_number === setNumber)
  const trajectories = new Map<string, ObserveRecord>()
  for (const record of records) if (record.collector === "spatial" && record.linked_action_id) trajectories.set(record.linked_action_id, record)

  const links: AttackDefenseLink[] = []
  actions.forEach((attack, index) => {
    if (attack.skill !== "ataque" || attack.side !== side || attack.result !== "certo") return
    const next = actions[index + 1]
    const defense = next && next.skill === "defesa" && next.side !== side ? next : null
    const trajectory = trajectories.get(attack.id) ?? null
    links.push({ attack, trajectory, defense, ballFrom: defense ? trajectory?.origin ?? null : null, defenseZone: defense ? trajectory?.destination ?? null : null, defenseOutcome: defense ? (defense.result === "erro" ? "errada" : "certa") : null })
  })
  return links
}
