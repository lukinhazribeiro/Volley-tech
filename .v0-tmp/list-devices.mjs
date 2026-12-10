const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
const login = await fetch(url + "/auth/v1/token?grant_type=password", {
  method: "POST",
  headers: { apikey: anon, "Content-Type": "application/json" },
  body: JSON.stringify({ email: "guia-capturas@volleytech.test", password: "Guia#Temp2026x" }),
}).then(r => r.json())
console.log("uid", login.user?.id)
const res = await fetch(url + "/rest/v1/rpc/observe_list_devices", {
  method: "POST",
  headers: { apikey: anon, Authorization: "Bearer " + login.access_token, "Content-Type": "application/json" },
  body: JSON.stringify({ p_match: "f83c0c5e-5a6f-4a0e-ad9b-83ff41c90ca6", p_ttl: 600 }),
})
console.log(res.status, (await res.text()).slice(0, 600))
