"use client"

import { useId, useState } from "react"
import type { ObserveRecord } from "@/lib/observe-volleyball/data"
import { attackDirection } from "@/lib/observe-volleyball/attack-directions"
import { HudFrame } from "./hud-frame"

const origins: Record<string, [number, number]> = { P4: [22, 57], P3: [50, 57], P2: [78, 57], P5: [22, 87], P6: [50, 87], P1: [78, 87] }
// Quadra adversária vista de trás de quem ataca: a P4 (esquerda) enfrenta a zona 2 e a P2 (direita) enfrenta a zona 4.
const destinations: Record<number, [number, number]> = { 2: [22, 42], 3: [50, 42], 4: [78, 42], 9: [22, 28], 8: [50, 28], 7: [78, 28], 1: [22, 13], 6: [50, 13], 5: [78, 13] }
const CYAN = "#22d3ee"
const ORANGE = "#fb923c"

export function AttackDirectionCourt({ spatial }: { spatial: ObserveRecord[] }) {
  const id = useId().replace(/:/g, "")
  const [origin, setOrigin] = useState("Todas")
  const available = Object.keys(origins).filter(position => spatial.some(r => r.origin === position && r.destination !== null))
  const paths = new Map<string, { origin: string; destination: number; count: number }>()
  for (const row of spatial) {
    if (!row.origin || !origins[row.origin] || row.destination === null || !destinations[row.destination] || (origin !== "Todas" && row.origin !== origin)) continue
    const key = `${row.origin}-${row.destination}`
    const path = paths.get(key)
    if (path) path.count++
    else paths.set(key, { origin: row.origin, destination: row.destination, count: 1 })
  }
  const entries = Array.from(paths.values()).sort((a, b) => b.count - a.count || a.origin.localeCompare(b.origin) || a.destination - b.destination)
  const total = entries.reduce((sum, entry) => sum + entry.count, 0)
  const peak = Math.max(...entries.map(entry => entry.count), 1)
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-1" aria-label="Filtrar trajetórias por origem">{["Todas", ...available].map(position => <button type="button" key={position} className={`button ${origin === position ? "active" : ""}`} aria-pressed={origin === position} onClick={() => setOrigin(position)}>{position === "Todas" ? "Todas as origens" : position}</button>)}</div>
    <HudFrame>
      <svg viewBox="0 0 100 100" role="img" aria-label={`Quadra com ${total} ataques na seleção. A tabela abaixo descreve as trajetórias.`} className="obs-hud-court">
        <defs>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.9" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect x="8" y="4" width="84" height="46" fill={CYAN} fillOpacity="0.05" stroke={CYAN} strokeOpacity="0.55" strokeWidth="0.6" />
        <rect x="8" y="50" width="84" height="46" fill={CYAN} fillOpacity="0.02" stroke={CYAN} strokeOpacity="0.25" strokeWidth="0.6" />
        {[36, 64].map(x => <line key={`v${x}`} x1={x} y1="4" x2={x} y2="50" stroke={CYAN} strokeOpacity="0.3" strokeWidth="0.35" strokeDasharray="1.5 1.5" />)}
        {[19, 35].map(y => <line key={`h${y}`} x1="8" y1={y} x2="92" y2={y} stroke={CYAN} strokeOpacity="0.3" strokeWidth="0.35" strokeDasharray="1.5 1.5" />)}
        <line x1="4" y1="50" x2="96" y2="50" stroke={ORANGE} strokeWidth="1.2" style={{ filter: `url(#${id}-glow)` }} />
        <text x="94" y="53.6" textAnchor="end" fontSize="2.6" letterSpacing="0.4" fill={ORANGE} fillOpacity="0.9" fontWeight="bold">REDE</text>
        {Object.entries(destinations).map(([zone, [x, y]]) => <g key={zone}><circle cx={x} cy={y - 4.2} r="2.5" fill="#020617" stroke={CYAN} strokeOpacity="0.5" strokeWidth="0.3" /><text x={x} y={y - 3.2} textAnchor="middle" fontSize="3" fontWeight="bold" fill="#67e8f9">{zone}</text></g>)}
        {entries.map(entry => {
          const [x1, y1] = origins[entry.origin]
          const [x2, y2] = destinations[entry.destination]
          const color = entry.count === peak ? ORANGE : CYAN
          return <g key={`${entry.origin}-${entry.destination}`}><title>{`${entry.origin} para zona ${entry.destination}: ${attackDirection(entry.origin, entry.destination) ?? "não classificado"}, ${entry.count} ${entry.count === 1 ? "ataque" : "ataques"}`}</title><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={Math.min(2.4, 0.7 + entry.count * 0.2)} strokeLinecap="round" opacity="0.9" style={{ filter: `url(#${id}-glow)` }} /><circle cx={x2} cy={y2} r="1.6" fill={color} style={{ filter: `url(#${id}-glow)` }} /></g>
        })}
        {Object.entries(origins).map(([position, [x, y]]) => <g key={position}><circle cx={x} cy={y} r="3.9" fill="#0f172a" stroke={CYAN} strokeWidth="0.6" style={{ filter: `url(#${id}-glow)` }} /><text x={x} y={y + 1.1} textAnchor="middle" fontSize="3.2" fontWeight="bold" fill="#e2e8f0">{position}</text></g>)}
      </svg>
    </HudFrame>
    <p className="obs-caption">Vista de trás de quem ataca: a P4 enfrenta a zona 2 e a P2 enfrenta a zona 4. A espessura indica a quantidade de ataques; a trajetória mais usada fica em laranja.</p>
    {entries.length ? <div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Origem → zona</th><th>Direção</th><th>Qtd.</th></tr></thead><tbody>{entries.map(entry => <tr key={`${entry.origin}-${entry.destination}`}><th>{entry.origin} → {entry.destination}</th><td>{attackDirection(entry.origin, entry.destination) ?? "Não classificado"}</td><td>{entry.count}</td></tr>)}</tbody></table></div> : <p className="obs-empty">Nenhuma trajetória para esta origem.</p>}
  </div>
}
