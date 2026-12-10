const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
const match = "f83c0c5e-5a6f-4a0e-ad9b-83ff41c90ca6"

const login = await fetch(url + "/auth/v1/token?grant_type=password", {
  method: "POST",
  headers: { apikey: anon, "Content-Type": "application/json" },
  body: JSON.stringify({ email: "guia-capturas@volleytech.test", password: "Guia#Temp2026x" }),
}).then(r => r.json())
const token = login.access_token
if (!token) throw new Error(JSON.stringify(login).slice(0, 200))

const devices = [
  ["sim-device-2", "coletor_2", "Tablet da arquibancada"],
  ["sim-device-3", "tecnico", "Notebook do técnico"],
  ["sim-device-4", "auxiliar", "Celular do auxiliar"],
]
for (const [device, role, label] of devices) {
  const res = await fetch(url + "/rest/v1/rpc/observe_claim_role", {
    method: "POST",
    headers: { apikey: anon, Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ p_match: match, p_device: device, p_role: role, p_label: label, p_ttl: 600 }),
  })
  console.log(role, res.status, (await res.text()).slice(0, 120))
}
