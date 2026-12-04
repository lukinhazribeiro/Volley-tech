import { test } from "node:test"
import assert from "node:assert/strict"
import { adjustmentFor, effectiveRecords, matchScore, pointSequence } from "../lib/observe-volleyball/scoring.ts"
import { attackDirection } from "../lib/observe-volleyball/attack-directions.ts"
import { playerStats } from "../lib/observe-volleyball/player-stats.ts"
import { computeTGP } from "../lib/tgp.ts"
import { appendPairedRecord } from "../lib/observe-volleyball/pair-records.ts"
import { currentServingSide, onCourtSetter, serveGainedBy } from "../lib/observe-volleyball/lineup.ts"
import { closeSetChanges, defaultSetTargets, reopenSetChanges, setsWon, setTarget, setWinner } from "../lib/observe-volleyball/sets.ts"

let id = 0
const action = (skill, result, side, set = 1, match = "match") => ({ id: String(++id), match_id: match, collector: "action", skill, result, side, set_number: set })

test("saque acompanha erro do central e identifica o levantador em quadra", () => {
  const records = [action("saque", "erro", "A")]
  assert.equal(currentServingSide(records, 1, "A"), "B")
  assert.equal(currentServingSide(records, 2, "A"), "A")
  const team = { players: [{ id: "one", role: "levantador", number: 1 }, { id: "two", role: "levantador", number: 2 }], formation: { P1: "one", P2: "two" } }
  assert.equal(onCourtSetter(team).player.id, "one")
  team.formation.P1 = null
  assert.equal(onCourtSetter(team).player.id, "two")
})

test("associa em sequência sem aguardar a equipe escolhida no coletor espacial", () => {
  const first = { ...action("saque", "certo", "B"), linked_action_id: null }
  const second = { ...action("saque", "ponto", "A"), linked_action_id: null }
  const spatial = { ...action("saque", null, "A"), collector: "spatial", linked_action_id: null }
  const paired = appendPairedRecord([first, second], spatial)
  assert.equal(paired[2].linked_action_id, first.id)
  assert.equal(paired[2].side, "B")
  const later = { ...spatial, id: "another" }
  assert.equal(appendPairedRecord(paired, later)[3].linked_action_id, second.id)
  const inReverseOrder = appendPairedRecord([spatial], first)
  assert.equal(inReverseOrder[0].linked_action_id, first.id)
  assert.equal(inReverseOrder[0].side, "B")
  assert.equal(appendPairedRecord([first], { ...spatial, set_number: 2 })[1].linked_action_id, null)
  assert.equal(appendPairedRecord([first], { ...spatial, skill: "ataque" })[1].linked_action_id, null)
})

test("bloqueio ponto adversário transforma ataque certo em erro sem duplicar o ponto", () => {
  const attack = action("ataque", "certo", "A")
  const spatial = { id: "spatial", collector: "spatial", match_id: "match" }
  const records = [attack, spatial, action("bloqueio", "ponto", "B")]
  assert.equal(effectiveRecords(records)[0].result, "erro")
  assert.equal(attack.result, "certo")
  assert.deepEqual(matchScore(records), { A: 0, B: 1 })
  assert.deepEqual(matchScore([action("ataque", "erro", "A"), action("bloqueio", "ponto", "B")]), { A: 0, B: 1 })
})

test("não altera ataques fora da sequência, da equipe, do set ou da partida", () => {
  assert.equal(effectiveRecords([action("ataque", "certo", "A"), action("bloqueio", "ponto", "A")])[0].result, "certo")
  assert.equal(effectiveRecords([action("ataque", "certo", "A"), action("bloqueio", "ponto", "B", 2)])[0].result, "certo")
  assert.equal(effectiveRecords([action("ataque", "certo", "A"), action("bloqueio", "ponto", "B", 1, "other")])[0].result, "certo")
  assert.equal(effectiveRecords([action("ataque", "certo", "A"), action("defesa", "VL", "B"), action("bloqueio", "ponto", "B")])[0].result, "certo")
  assert.equal(effectiveRecords([action("ataque", "ponto", "A"), action("bloqueio", "ponto", "B")])[0].result, "ponto")
})

test("planilha detalha fundamentos e calcula TP, TE, TG e TGP", () => {
  const playerAction = (skill, result, detail = null) => ({ ...action(skill, result, "A"), player_number: 7, detail })
  const records = [playerAction("passe", "A"), playerAction("passe", "C"), playerAction("saque", "ponto"), playerAction("ataque", "certo"), playerAction("bloqueio", "ponto"), playerAction("defesa", "erro", "AT"), playerAction("levantamento", "P"), { ...action("bloqueio", "ponto", "B"), player_number: 8 }]
  const stats = playerStats(effectiveRecords(records), 7)
  assert.deepEqual(stats.passes, { A: 1, B: 0, C: 1, erro: 0 })
  assert.deepEqual(stats.skills.ataque, { certo: 1, ponto: 0, erro: 0 })
  assert.equal(stats.defenses.AT, 1)
  assert.equal(stats.settings.P, 1)
  assert.deepEqual({ tp: stats.tp, te: stats.te, tg: stats.tg }, { tp: 5, te: 2, tg: 2 })
  assert.equal(computeTGP(stats), 49)
  const blocked = playerStats(effectiveRecords([playerAction("ataque", "certo"), action("bloqueio", "ponto", "B")]), 7)
  assert.deepEqual(blocked.skills.ataque, { certo: 0, ponto: 0, erro: 1 })
})

test("classifica origens e destinos de ataque", () => {
  const cases = {
    P4: { 1: "Diagonal longa", 5: "Paralela", 6: "Paragonal", 9: "Diagonal média", 2: "Diagonal curta", 3: "Pingo cruzado", 8: "Pingo centralizado", 7: "Pingo paralelo" },
    P2: { 5: "Diagonal longa", 1: "Paralela", 6: "Paragonal", 7: "Diagonal média", 4: "Diagonal curta", 3: "Pingo cruzado", 8: "Pingo centralizado", 9: "Pingo paralelo" },
    P3: { 1: "Diagonal longa", 5: "Diagonal longa", 7: "Diagonal média", 9: "Diagonal média", 6: "Paralela", 4: "Pingo lateral", 2: "Pingo lateral", 8: "Pingo centralizado" },
  }
  for (const [origin, zones] of Object.entries(cases)) for (const [zone, label] of Object.entries(zones)) assert.equal(attackDirection(origin, Number(zone)), label)
  for (let zone = 1; zone <= 9; zone++) {
    assert.equal(attackDirection("P1", zone), attackDirection("P2", zone))
    assert.equal(attackDirection("P5", zone), attackDirection("P4", zone))
    assert.equal(attackDirection("P6", zone), attackDirection("P3", zone))
  }
  assert.equal(attackDirection("P3", 3), null)
})

test("sets: padrão 25 com decisivo de 15 e fechamento com 2 pontos de diferença", () => {
  assert.deepEqual(defaultSetTargets(5), [25, 25, 25, 25, 15])
  assert.deepEqual(defaultSetTargets(3), [25, 25, 15, 25, 25])
  assert.deepEqual(defaultSetTargets(2), [25, 25, 25, 25, 25])
  assert.equal(setTarget([25, 25, 15], 3), 15)
  assert.equal(setTarget([], 2), 25)
  assert.equal(setWinner({ A: 25, B: 24 }, 25), null)
  assert.equal(setWinner({ A: 26, B: 24 }, 25), "A")
  assert.equal(setWinner({ A: 14, B: 16 }, 15), "B")
  assert.equal(setWinner({ A: 24, B: 20 }, 25), null)
})

test("sets: encerrar avança para o próximo set, reabrir volta e a contagem usa só sets fechados", () => {
  const match = { set_limit: 3, set_targets: [25, 25, 15], current_set: 1, closed_sets: [] }
  const closed = closeSetChanges(match, 1)
  assert.deepEqual(closed, { closed_sets: [1], current_set: 2 })
  const last = closeSetChanges({ ...match, closed_sets: [1, 2], current_set: 3 }, 3)
  assert.deepEqual(last, { closed_sets: [1, 2, 3], current_set: 3 })
  assert.deepEqual(reopenSetChanges({ ...match, closed_sets: [1, 2], current_set: 3 }, 2), { closed_sets: [1], current_set: 2 })
  const scores = { 1: { A: 25, B: 20 }, 2: { A: 18, B: 25 }, 3: { A: 10, B: 7 } }
  assert.deepEqual(setsWon([1, 2], n => scores[n]), { A: 1, B: 1 })
})

test("placar: ajuste manual guarda só a diferença por set e não altera as estatísticas", () => {
  const rows = [action("ataque", "ponto", "A", 1, "adj"), action("ataque", "ponto", "A", 1, "adj"), action("ataque", "ponto", "B", 1, "adj"), action("ataque", "ponto", "B", 2, "adj")]
  assert.deepEqual(matchScore(rows, 1), { A: 2, B: 1 })
  const delta = adjustmentFor(rows, 1, { A: 5, B: 0 })
  assert.deepEqual(delta, { A: 3, B: -1 })
  const adjustments = { 1: delta }
  assert.deepEqual(matchScore(rows, 1, adjustments), { A: 5, B: 0 })
  assert.deepEqual(matchScore(rows, 2, adjustments), { A: 0, B: 1 })
  assert.deepEqual(matchScore(rows, undefined, adjustments), { A: 5, B: 1 })
  assert.deepEqual(matchScore(rows, 1, { 1: { A: -9, B: 0 } }), { A: 0, B: 1 })
  assert.deepEqual(matchScore(rows, 1, null), { A: 2, B: 1 })
})

test("rodízio automático gira só a equipe que recupera o saque", () => {
  const rally = [action("ataque", "ponto", "A")]
  assert.equal(serveGainedBy([], rally, 1, "A"), null)
  assert.equal(serveGainedBy([], [action("ataque", "ponto", "B")], 1, "A"), "B")
  assert.equal(serveGainedBy([], [action("saque", "erro", "A")], 1, "A"), "B")
  assert.equal(serveGainedBy([action("ataque", "ponto", "B")], [action("ataque", "ponto", "B"), action("ataque", "erro", "B")], 1, "A"), "A")
  assert.equal(serveGainedBy([], [action("recepcao", "certo", "B", 2)], 1, "A"), null)
  assert.equal(serveGainedBy([], [action("ataque", "ponto", "B", 2)], 1, "A"), null)
})

test("set termina com 2 pontos de diferença, também no set de 15", () => {
  assert.equal(setWinner({ A: 25, B: 24 }, 25), null)
  assert.equal(setWinner({ A: 26, B: 24 }, 25), "A")
  assert.equal(setWinner({ A: 28, B: 30 }, 25), "B")
  assert.equal(setWinner({ A: 15, B: 14 }, 15), null)
  assert.equal(setWinner({ A: 16, B: 14 }, 15), "A")
  assert.equal(setWinner({ A: 14, B: 16 }, 15), "B")
})

test("sequência de pontos acumula o placar ponto a ponto", () => {
  const points = pointSequence([action("ataque", "ponto", "A", 3), action("saque", "erro", "A", 3), action("ataque", "certo", "B", 3), action("ataque", "ponto", "B", 4)], 3)
  assert.deepEqual(points.map(p => [p.n, p.A, p.B, p.side]), [[0, 0, 0, null], [1, 1, 0, "A"], [2, 1, 1, "B"]])
})
