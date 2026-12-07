"use client"

import { deviceRoles, MAX_DEVICES, type DeviceRole, type DeviceSlot } from "@/lib/observe-volleyball/devices"

type Props = { role: DeviceRole | null; deviceId: string; devices: DeviceSlot[]; live: boolean; error: string; busy: boolean; onSelect: (role: DeviceRole | null) => void }

export function DeviceBar({ role, deviceId, devices, live, error, busy, onSelect }: Props) {
  const online = devices.filter(device => device.active)
  const holder = (id: DeviceRole) => devices.find(device => device.role === id && device.active)
  return <section className="panel flex flex-col gap-3 p-4" aria-label="Aparelhos conectados">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="text-sm font-black uppercase tracking-wide">Aparelhos conectados · {online.length}/{MAX_DEVICES}</h3>
        <p className="muted text-xs">Entre com a mesma conta em até 4 aparelhos. Cada função só pode ser usada por um aparelho por vez.</p>
      </div>
      <span className="obs-chip flex items-center gap-2 text-xs" role="status"><span className="obs-live-dot" data-live={live} aria-hidden="true" />{live ? "Tempo real ativo" : "Atualizando por intervalo"}</span>
    </div>
    <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">Função deste aparelho
      <select className="field w-auto" value={role ?? ""} disabled={busy || !deviceId} onChange={event => onSelect((event.target.value || null) as DeviceRole | null)}>
        <option value="">Aparelho único (todas as telas)</option>
        {deviceRoles.map(item => { const taken = holder(item.id); const mine = taken?.device_id === deviceId; return <option key={item.id} value={item.id} disabled={!!taken && !mine}>{item.label}{taken && !mine ? " · em uso" : ""}</option> })}
      </select>
    </label>
    <ul className="obs-device-list">{deviceRoles.map(item => {
      const taken = holder(item.id)
      const mine = !!taken && taken.device_id === deviceId
      return <li key={item.id} className="obs-device-slot" data-state={mine ? "mine" : taken ? "busy" : "free"}>
        <strong>{item.label}</strong>
        <span className="muted">{mine ? "Este aparelho" : taken ? `Online · ${taken.label || "outro aparelho"}` : "Livre"}</span>
      </li>
    })}</ul>
    {error && <p role="alert" className="text-sm font-semibold text-[var(--obs-accent)]">{error}</p>}
  </section>
}
