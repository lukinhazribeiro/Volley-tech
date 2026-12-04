import type { ObserveRecord, Skill } from "./data"

type Outcome = { certo: number; ponto: number; erro: number }
type PlayerSkill = Exclude<Skill, "adversario">

export function playerStats(actions: ObserveRecord[], playerNumber: number) {
  const skills: Record<PlayerSkill, Outcome> = {
    passe: { certo: 0, ponto: 0, erro: 0 },
    saque: { certo: 0, ponto: 0, erro: 0 },
    ataque: { certo: 0, ponto: 0, erro: 0 },
    bloqueio: { certo: 0, ponto: 0, erro: 0 },
    defesa: { certo: 0, ponto: 0, erro: 0 },
    levantamento: { certo: 0, ponto: 0, erro: 0 },
  }
  const passes = { A: 0, B: 0, C: 0, erro: 0 }
  const defenses = { AT: 0, CO: 0, VL: 0 }
  const settings = { P: 0, M: 0, O: 0, F: 0, S: 0 }
  for (const action of actions) {
    if (action.collector !== "action" || action.player_number !== playerNumber || action.skill === "adversario") continue
    const outcome = action.result === "erro" || (action.skill === "passe" && action.result === "C") ? "erro" : action.result === "ponto" ? "ponto" : "certo"
    skills[action.skill][outcome]++
    if (action.skill === "passe" && action.result && action.result in passes) passes[action.result as keyof typeof passes]++
    if (action.skill === "defesa") {
      const context = action.detail ?? action.result
      if (context && context in defenses) defenses[context as keyof typeof defenses]++
    }
    if (action.skill === "levantamento" && action.result && action.result in settings) settings[action.result as keyof typeof settings]++
  }
  const all = Object.values(skills)
  const tp = all.reduce((sum, item) => sum + item.certo + item.ponto, 0)
  const te = all.reduce((sum, item) => sum + item.erro, 0)
  const tg = skills.saque.ponto + skills.ataque.ponto + skills.bloqueio.ponto
  return { skills, passes, defenses, settings, tp, te, tg }
}
