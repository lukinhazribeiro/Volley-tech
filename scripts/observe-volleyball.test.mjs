import { test } from "node:test"
import assert from "node:assert/strict"
import { effectiveRecords, matchScore } from "../lib/observe-volleyball/scoring.ts"
import { attackDirection } from "../lib/observe-volleyball/attack-directions.ts"

let id = 0
const action = (skill, result, side, set = 1, match = "match") => ({ id: String(++id), match_id: match, collector: "action", skill, result, side, set_number: set })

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
