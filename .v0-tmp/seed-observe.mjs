const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const H = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "return=representation" }

const users = await (await fetch(url + "/auth/v1/admin/users?per_page=200", { headers: H })).json()
const user = users.users.find(u => u.email === "guia-capturas@volleytech.test")
if (!user) throw new Error("usuário não encontrado")

await fetch(url + "/rest/v1/observe_matches?user_id=eq." + user.id, { method: "DELETE", headers: H })

let seed = 7
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const pick = a => a[Math.floor(rnd() * a.length)]
const uid = () => crypto.randomUUID()

function team(side, name, names) {
  const base = [["levantador", "P1"], ["central", "P2"], ["ponteiro", "P3"], ["oposto", "P4"], ["central", "P5"], ["ponteiro", "P6"]]
  const players = base.map(([role, pos], i) => ({ id: uid(), number: i + 1, name: names[i], team: side, posicao: pos, role }))
  players.push({ id: uid(), number: 7, name: names[6], team: side, posicao: null, role: "libero" })
  for (let n = 8; n <= 12; n++) players.push({ id: uid(), number: n, name: names[n - 1], team: side, posicao: null, role: null })
  const formation = {}
  base.forEach(([, pos], i) => { formation[pos] = players[i].id })
  return { side, name, players, formation, liberoId: players[6].id, liberoReplaces: [players[1].id, players[4].id], setterPosicao: "P1" }
}
const A = team("A", "Minas Vôlei Clube", ["Helena Prado", "Marina Souza", "Bia Carvalho", "Júlia Ramos", "Carla Teixeira", "Larissa Dias", "Paula Nunes", "Rita Lopes", "Sofia Melo", "Tânia Reis", "Vera Lima", "Yara Costa"])
const B = team("B", "Sesi Bauru", ["Camila Rocha", "Fernanda Alves", "Gabi Moreira", "Isabela Cruz", "Letícia Barros", "Mônica Freitas", "Natália Pires", "Olívia Nogueira", "Patrícia Leal", "Renata Viana", "Simone Araújo", "Talita Gomes"])

const matchBody = { user_id: user.id, team_a_name: A.name, team_b_name: B.name, team_a: A, team_b: B, set_limit: 3, set_targets: [25, 25, 15], current_set: 2, closed_sets: [1], score_adjustments: {} }
const r = await fetch(url + "/rest/v1/observe_matches", { method: "POST", headers: H, body: JSON.stringify(matchBody) })
const created = await r.json()
if (!r.ok) throw new Error(JSON.stringify(created))
const match = created[0]
console.log("match", match.id)

const teams = { A, B }
const other = s => (s === "A" ? "B" : "A")
const rows = []
let clock = Date.now() - 3 * 60 * 60 * 1000
const tick = () => (clock += 4000 + Math.floor(rnd() * 6000))
const athlete = (side, roles) => pick(teams[side].players.filter(p => p.posicao && (!roles || roles.includes(p.role))))
function act(side, set, skill, result, p, detail = null) {
  rows.push({ match_id: match.id, user_id: user.id, collector: "action", side, set_number: set, skill, player_number: p ? p.number : null, player_name: p ? p.name : null, position: p ? p.posicao : null, result, origin: null, destination: null, detail, created_at: new Date(tick()).toISOString() })
}
function spatial(side, set, skill, origin, destination, detail) {
  rows.push({ match_id: match.id, user_id: user.id, collector: "spatial", side, set_number: set, skill, player_number: null, player_name: null, position: null, result: null, origin, destination, detail, created_at: new Date(tick()).toISOString() })
}
const attackDetails = ["Diagonal longa", "Diagonal média", "Diagonal curta", "Pingo cruzado", "Pingo paralelo", "Paragonal", "Reto", "Bola de segunda"]
const serveDetails = ["Chão", "Flutuante", "Flutuante", "Viagem"]

function attack(side, set, result) {
  const hitter = athlete(side, ["ponteiro", "oposto", "central"])
  const origin = hitter.role === "central" ? "P3" : pick(["P4", "P2", "P5", "P6"])
  act(side, set, "ataque", result, hitter)
  spatial(side, set, "ataque", origin, 1 + Math.floor(rnd() * 9), pick(attackDetails))
}
function setUp(side, set, quality) {
  act(side, set, "levantamento", quality, athlete(side, ["levantador"]))
}
function serve(server, set, result) {
  act(server, set, "saque", result, athlete(server, ["levantador", "ponteiro", "oposto", "central"]))
  spatial(server, set, "saque", pick(["P5", "P6", "P1"]), 1 + Math.floor(rnd() * 9), pick(serveDetails))
}
function rally(set, server, winner) {
  const receiver = other(server)
  const roll = rnd()
  if (winner === server && roll < 0.12) return serve(server, set, "ponto")
  if (winner === receiver && roll > 0.9) return serve(server, set, "erro")
  serve(server, set, "certo")
  act(receiver, set, "passe", pick(["A", "A", "B", "B", "C"]), athlete(receiver, ["ponteiro", "oposto"]))
  setUp(receiver, set, pick(["P", "M", "M", "O"]))
  if (rnd() < 0.55) {
    attack(receiver, set, "certo")
    act(server, set, "defesa", "auto", athlete(server, ["ponteiro", "central"]), "defesa de ataque")
    setUp(server, set, pick(["P", "M", "O"]))
    if (winner === server) return attack(server, set, "ponto")
    attack(server, set, "certo")
    act(receiver, set, "defesa", "auto", athlete(receiver, ["ponteiro"]), "defesa de ataque")
    setUp(receiver, set, "M")
  }
  const f = rnd()
  if (winner === receiver) {
    if (f < 0.18) { act(server, set, "bloqueio", "erro", athlete(server, ["central", "oposto"])); return attack(receiver, set, "certo") }
    return attack(receiver, set, "ponto")
  }
  if (f < 0.2) return attack(receiver, set, "erro")
  if (f < 0.35) { attack(receiver, set, "certo"); return act(server, set, "bloqueio", "ponto", athlete(server, ["central", "oposto"])) }
  if (f < 0.45) return act(receiver, set, "adversario", "erro", null)
  attack(receiver, set, "certo")
  act(server, set, "defesa", "auto", athlete(server, ["ponteiro"]), "defesa de ataque")
  setUp(server, set, "M")
  attack(server, set, "ponto")
}
function playSet(set, targetA, targetB) {
  let server = set === 1 ? "A" : "B"
  const seq = [...Array(targetA).fill("A"), ...Array(targetB).fill("B")]
  for (let i = seq.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [seq[i], seq[j]] = [seq[j], seq[i]] }
  if (targetA > targetB && seq.at(-1) !== "A") { const k = seq.lastIndexOf("A"); [seq[k], seq[seq.length - 1]] = [seq[seq.length - 1], seq[k]] }
  for (const w of seq) { rally(set, server, w); server = w }
}
playSet(1, 25, 21)
playSet(2, 14, 12)

for (const row of rows) {
  const res = await fetch(url + "/rest/v1/observe_records", { method: "POST", headers: { ...H, Prefer: "return=minimal" }, body: JSON.stringify(row) })
  if (!res.ok) throw new Error(await res.text())
}
console.log("records", rows.length)
