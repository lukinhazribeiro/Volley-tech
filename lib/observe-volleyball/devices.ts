import { createClient } from "@/lib/supabase/client"

export type DeviceRole = "coletor_1" | "coletor_2" | "tecnico" | "auxiliar"
export type Tab = "action" | "spatial" | "monitor"
export type DeviceSlot = { role: DeviceRole; device_id: string; label: string; active: boolean }

export const deviceRoles: Array<{ id: DeviceRole; label: string; hint: string }> = [
  { id: "coletor_1", label: "Coletor 1 · Ações", hint: "Registra ações e controla a partida" },
  { id: "coletor_2", label: "Coletor 2 · Trajetórias", hint: "Registra as trajetórias" },
  { id: "tecnico", label: "Técnico", hint: "Acompanha em tempo real" },
  { id: "auxiliar", label: "Auxiliar", hint: "Acompanha em tempo real" },
]

export const MAX_DEVICES = deviceRoles.length
export const HEARTBEAT_MS = 10_000
const ROLE_TTL_SECONDS = 30

export const roleLabel = (role: DeviceRole) => deviceRoles.find(item => item.id === role)?.label ?? role

// Aparelho sem função atribuída ("aparelho único") usa todas as telas, como antes.
export function allowedTabs(role: DeviceRole | null): Tab[] {
  if (role === "coletor_1") return ["action", "monitor"]
  if (role === "coletor_2") return ["spatial", "monitor"]
  if (role === "tecnico" || role === "auxiliar") return ["monitor"]
  return ["action", "spatial", "monitor"]
}

export const canControlMatch = (role: DeviceRole | null) => role === null || role === "coletor_1"

const DEVICE_KEY = "observe-device-id"
const roleKey = (matchId: string) => `observe-role:${matchId}`

export function getDeviceId(): string {
  const stored = window.localStorage.getItem(DEVICE_KEY)
  if (stored && stored.length >= 8) return stored
  const created = crypto.randomUUID()
  window.localStorage.setItem(DEVICE_KEY, created)
  return created
}

export function describeDevice(deviceId: string): string {
  const agent = window.navigator.userAgent
  const kind = /iPhone/.test(agent) ? "iPhone" : /iPad/.test(agent) ? "iPad" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows" : /Mac/.test(agent) ? "Mac" : "Aparelho"
  return `${kind} ${deviceId.slice(0, 4)}`
}

export function readStoredRole(matchId: string): DeviceRole | null {
  const value = window.localStorage.getItem(roleKey(matchId))
  return deviceRoles.some(item => item.id === value) ? (value as DeviceRole) : null
}
export const storeRole = (matchId: string, role: DeviceRole) => window.localStorage.setItem(roleKey(matchId), role)
export const clearStoredRole = (matchId: string) => window.localStorage.removeItem(roleKey(matchId))

export async function claimRole(matchId: string, deviceId: string, role: DeviceRole, label: string): Promise<{ ok: boolean; holder?: string }> {
  const { data, error } = await createClient().rpc("observe_claim_role", { p_match: matchId, p_device: deviceId, p_role: role, p_label: label, p_ttl: ROLE_TTL_SECONDS })
  if (error) throw new Error(error.message)
  return data as { ok: boolean; holder?: string }
}

export async function heartbeat(matchId: string, deviceId: string): Promise<DeviceRole | null> {
  const { data, error } = await createClient().rpc("observe_heartbeat", { p_match: matchId, p_device: deviceId })
  if (error) throw new Error(error.message)
  return (data as DeviceRole | null) ?? null
}

export async function releaseRole(matchId: string, deviceId: string) {
  const { error } = await createClient().rpc("observe_release_role", { p_match: matchId, p_device: deviceId })
  if (error) throw new Error(error.message)
}

export async function listDevices(matchId: string): Promise<DeviceSlot[]> {
  const { data, error } = await createClient().rpc("observe_list_devices", { p_match: matchId, p_ttl: ROLE_TTL_SECONDS })
  if (error) throw new Error(error.message)
  return (data ?? []) as DeviceSlot[]
}

// Canal privado "observe:<partida>": só o dono da partida consegue ouvir (policy em realtime.messages) e o aviso não leva dados.
// Ao receber "changed" o aparelho relê pelos caminhos normais, protegidos por RLS.
export function subscribeToMatch(matchId: string, onChange: () => void, onStatus: (live: boolean) => void) {
  const supabase = createClient()
  let channel: ReturnType<typeof supabase.channel> | null = null
  let cancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined
  supabase.realtime.setAuth().then(() => {
    if (cancelled) return
    channel = supabase.channel(`observe:${matchId}`, { config: { private: true } })
      .on("broadcast", { event: "changed" }, () => { clearTimeout(timer); timer = setTimeout(onChange, 120) })
      .subscribe(status => { if (!cancelled) onStatus(status === "SUBSCRIBED") })
  }).catch(() => onStatus(false))
  return () => {
    cancelled = true
    clearTimeout(timer)
    if (channel) void supabase.removeChannel(channel)
  }
}
