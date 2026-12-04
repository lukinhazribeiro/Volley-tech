"use client"

import { useState } from "react"
import type { ObserveRecord } from "@/lib/observe-volleyball/data"
import { attackDirection } from "@/lib/observe-volleyball/attack-directions"
import { COURT_BLUE, COURT_ORANGE, CourtChip, PerspectiveCourt, ZONE_COLUMNS, projectCourt, type CourtZone } from "@/components/court/perspective-court"
import { HudFrame } from "./hud-frame"

// Vista do atacante: P2 à esquerda enfrenta a zona 4 e P4 à direita enfrenta a zona 2.
// Origens com a mesma regra de destino ficam juntas: P2/P1, P3/P6 e P4/P5.
const originGroups: Record<string, string> = { P2: "P2/P1", P1: "P2/P1", P3: "P3/P6", P6: "P3/P6", P4: "P4/P5", P5: "P4/P5" }
const origins: Record<string, [number, number]> = { "P2/P1": [0.1, 0], "P3/P6": [0.5, 0], "P4/P5": [0.9, 0] }
const zoneRows: Record<number, number> = { 4: 0.17, 3: 0.17, 2: 0.17, 7: 0.5, 8: 0.5, 9: 0.5, 5: 0.83, 6: 0.83, 1: 0.83 }
const zones: CourtZone[] = Object.entries(zoneRows).map(([zone, v]) => ({ zone: Number(zone), u: ZONE_COLUMNS[Number(zone)], v }))

export function AttackDirectionCourt({ spatial }: { spatial: ObserveRecord[] }) {
  const [origin, setOrigin] = useState("Todas")
  const groupOf = (position: string | null) => (position ? originGroups[position] ?? null : null)
  const available = Object.keys(origins).filter(group => spatial.some(r => groupOf(r.origin) === group && r.destination !== null))
  const paths = new Map<string, { origin: string; destination: number; count: number }>()
  for (const row of spatial) {
    const group = groupOf(row.origin)
    if (!group || row.destination === null || !(row.destination in zoneRows) || (origin !== "Todas" && group !== origin)) continue
    const key = `${group}-${row.destination}`
    const path = paths.get(key)
    if (path) path.count++
    else paths.set(key, { origin: group, destination: row.destination, count: 1 })
  }
  const entries = Array.from(paths.values()).sort((a, b) => b.count - a.count || a.origin.localeCompare(b.origin) || a.destination - b.destination)
  const total = entries.reduce((sum, entry) => sum + entry.count, 0)
  const peak = Math.max(...entries.map(entry => entry.count), 1)
  const share = (count: number) => Math.round(count / Math.max(total, 1) * 100)
  const colorOf = (count: number) => (count === peak ? COURT_ORANGE : COURT_BLUE)
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-1" aria-label="Filtrar trajetórias por origem">{["Todas", ...available].map(position => <button type="button" key={position} className={`button ${origin === position ? "active" : ""}`} aria-pressed={origin === position} onClick={() => setOrigin(position)}>{position === "Todas" ? "Todas as origens" : position}</button>)}</div>
    <HudFrame>
      <div className="mx-auto w-full max-w-md">
        <PerspectiveCourt zones={zones} ariaLabel={`Quadra com ${total} ataques na seleção. A tabela abaixo descreve as trajetórias.`}>
          {glow => <>
            {entries.map(entry => {
              const [x1, y1] = projectCourt(...(origins[entry.origin] as [number, number]))
              const [x2, y2] = projectCourt(ZONE_COLUMNS[entry.destination], zoneRows[entry.destination])
              const color = colorOf(entry.count)
              return <g key={`${entry.origin}-${entry.destination}`}>
                <title>{`${entry.origin} para zona ${entry.destination}: ${attackDirection(entry.origin, entry.destination) ?? "não classificado"}, ${entry.count} ${entry.count === 1 ? "ataque" : "ataques"}`}</title>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={Math.min(7, 3 + entry.count * 0.5)} strokeLinecap="round" style={{ filter: `url(#${glow})` }} />
                <circle cx={x2} cy={y2} r="4" fill={color} stroke="#fff" strokeWidth="1" />
                <CourtChip x={(x1 + x2) / 2} y={(y1 + y2) / 2} r={11} label={`${share(entry.count)}%`} fill={color} stroke="#fff" fontSize={8.5} />
              </g>
            })}
            {Object.entries(origins).map(([position, [u, v]]) => { const [x, y] = projectCourt(u, v); return <CourtChip key={position} x={x} y={y} r={14} label={position} fill="#1d4ed8" stroke="#bfdbfe" fontSize={7.5} /> })}
          </>}
        </PerspectiveCourt>
      </div>
      {entries.length > 0 && <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0" aria-label="Legenda das trajetórias">{entries.map(entry => <li key={`${entry.origin}-${entry.destination}`} className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-900"><span className="inline-block size-3 rounded-full" style={{ backgroundColor: colorOf(entry.count) }} />{attackDirection(entry.origin, entry.destination) ?? "Não classificado"}: {entry.count} ({share(entry.count)}%)</li>)}</ul>}
    </HudFrame>
    <p className="obs-caption">Vista do atacante: a P2 enfrenta a zona 4 e a P4 enfrenta a zona 2. As origens P2/P1, P3/P6 e P4/P5 seguem a mesma regra de destino e ficam juntas. A espessura indica a quantidade de ataques; a trajetória mais usada fica em laranja.</p>
    {entries.length ? <div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Origem → zona</th><th>Direção</th><th>Qtd.</th></tr></thead><tbody>{entries.map(entry => <tr key={`${entry.origin}-${entry.destination}`}><th>{entry.origin} → {entry.destination}</th><td>{attackDirection(entry.origin, entry.destination) ?? "Não classificado"}</td><td>{entry.count}</td></tr>)}</tbody></table></div> : <p className="obs-empty">Nenhuma trajetória para esta origem.</p>}
  </div>
}
