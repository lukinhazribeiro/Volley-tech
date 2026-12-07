"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { claimRole, clearStoredRole, describeDevice, getDeviceId, HEARTBEAT_MS, heartbeat, listDevices, readStoredRole, releaseRole, roleLabel, storeRole, subscribeToMatch, type DeviceRole } from "@/lib/observe-volleyball/devices"

type Options = { matchId: string | null; onRemoteChange: () => void }

// Sessão deste aparelho na partida: assume uma função exclusiva (4 no máximo), renova a presença e escuta avisos em tempo real.
export function useDeviceSession({ matchId, onRemoteChange }: Options) {
  const [deviceId, setDeviceId] = useState("")
  const [role, setRole] = useState<DeviceRole | null>(null)
  const [error, setError] = useState("")
  const [live, setLive] = useState(false)
  const [busy, setBusy] = useState(false)
  const remoteChange = useRef(onRemoteChange)
  useEffect(() => { remoteChange.current = onRemoteChange })

  const { data: devices = [], mutate: refreshDevices } = useSWR(matchId && deviceId ? ["observe-devices", matchId] : null, ([, id]: [string, string]) => listDevices(id), { refreshInterval: HEARTBEAT_MS })

  useEffect(() => { setDeviceId(getDeviceId()) }, [])

  useEffect(() => {
    if (!matchId) return
    const stop = subscribeToMatch(matchId, () => { remoteChange.current(); void refreshDevices() }, setLive)
    return () => { stop(); setLive(false) }
  }, [matchId, refreshDevices])

  useEffect(() => {
    if (!matchId || !deviceId) return
    let active = true
    const stored = readStoredRole(matchId)
    if (stored) {
      claimRole(matchId, deviceId, stored, describeDevice(deviceId)).then(result => {
        if (!active) return
        if (result.ok) { setRole(stored); void refreshDevices() } else { clearStoredRole(matchId); setError(`${roleLabel(stored)} já está em uso por ${result.holder || "outro aparelho"}.`) }
      }).catch(() => undefined)
    }
    return () => { active = false; setRole(null); setError(""); void releaseRole(matchId, deviceId).catch(() => undefined) }
  }, [matchId, deviceId, refreshDevices])

  useEffect(() => {
    if (!matchId || !deviceId || !role) return
    const beat = async () => {
      try {
        if ((await heartbeat(matchId, deviceId)) === role) return
        const result = await claimRole(matchId, deviceId, role, describeDevice(deviceId))
        if (result.ok) return
        clearStoredRole(matchId)
        setRole(null)
        setError("Outro aparelho assumiu esta função. Escolha outra para continuar.")
        void refreshDevices()
      } catch {
        // Sem conexão agora: tenta de novo no próximo ciclo; a função expira sozinha se o aparelho sumir.
      }
    }
    const onVisible = () => { if (document.visibilityState === "visible") void beat() }
    const timer = setInterval(() => void beat(), HEARTBEAT_MS)
    document.addEventListener("visibilitychange", onVisible)
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible) }
  }, [matchId, deviceId, role, refreshDevices])

  const select = useCallback(async (next: DeviceRole | null) => {
    if (!matchId || !deviceId) return
    setError(""); setBusy(true)
    try {
      if (next === null) {
        await releaseRole(matchId, deviceId)
        clearStoredRole(matchId)
        setRole(null)
        return
      }
      const result = await claimRole(matchId, deviceId, next, describeDevice(deviceId))
      if (!result.ok) { setError(`${roleLabel(next)} já está em uso por ${result.holder || "outro aparelho"}.`); return }
      storeRole(matchId, next)
      setRole(next)
    } catch {
      setError("Não foi possível trocar a função. Verifique a conexão e tente novamente.")
    } finally {
      setBusy(false)
      void refreshDevices()
    }
  }, [matchId, deviceId, refreshDevices])

  return { deviceId, role, devices, live, error, busy, select }
}
