"use client"

import { useState } from "react"
import type { ObserveRecord } from "@/lib/observe-volleyball/data"
import { attackDirection } from "@/lib/observe-volleyball/attack-directions"

const origins: Record<string, [number, number]> = { P4: [22, 57], P3: [50, 57], P2: [78, 57], P5: [22, 87], P6: [50, 87], P1: [78, 87] }
const destinations: Record<number, [number, number]> = { 4: [22, 42], 3: [50, 42], 2: [78, 42], 7: [22, 28], 8: [50, 28], 9: [78, 28], 5: [22, 13], 6: [50, 13], 1: [78, 13] }

export function AttackDirectionCourt({ spatial }: { spatial: ObserveRecord[] }) {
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
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-1" aria-label="Filtrar trajetórias por origem">{["Todas", ...available].map(position => <button type="button" key={position} className={`button ${origin === position ? "active" : ""}`} aria-pressed={origin === position} onClick={() => setOrigin(position)}>{position === "Todas" ? "Todas as origens" : position}</button>)}</div>
    <svg viewBox="0 0 100 100" role="img" aria-label={`Quadra com ${total} ataques na seleção. A tabela abaixo descreve as trajetórias.`} className="w-full rounded border border-[var(--obs-border)]">
      <rect x="8" y="4" width="84" height="92" fill="var(--obs-surface)" stroke="var(--obs-border)" strokeWidth="1" />
      {[36, 64].map(x => <line key={`v${x}`} x1={x} y1="4" x2={x} y2="50" stroke="var(--obs-border)" strokeWidth="0.5" />)}
      {[19, 35].map(y => <line key={`h${y}`} x1="8" y1={y} x2="92" y2={y} stroke="var(--obs-border)" strokeWidth="0.5" />)}
      <line x1="8" y1="50" x2="92" y2="50" stroke="var(--obs-ink)" strokeWidth="1.3" />
      {Object.entries(destinations).map(([zone, [x, y]]) => <text key={zone} x={x} y={y - 4} textAnchor="middle" fontSize="3.4" fill="var(--obs-ink)">{zone}</text>)}
      {entries.map(entry => { const [x1, y1] = origins[entry.origin]; const [x2, y2] = destinations[entry.destination]; return <g key={`${entry.origin}-${entry.destination}`}><title>{`${entry.origin} para zona ${entry.destination}: ${attackDirection(entry.origin, entry.destination) ?? "não classificado"}, ${entry.count} ${entry.count === 1 ? "ataque" : "ataques"}`}</title><line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--obs-accent)" strokeWidth={Math.min(2.4, 0.8 + entry.count * 0.2)} strokeLinecap="round" opacity="0.8" /><circle cx={x2} cy={y2} r="1.5" fill="var(--obs-accent)" /></g> })}
      {Object.entries(origins).map(([position, [x, y]]) => <g key={position}><circle cx={x} cy={y} r="3.8" fill="var(--obs-ink)" /><text x={x} y={y + 1.1} textAnchor="middle" fontSize="3.3" fontWeight="bold" fill="var(--obs-surface)">{position}</text></g>)}
    </svg>
    <p className="obs-caption">As linhas partem da origem e terminam no ponto de destino. A espessura indica a quantidade de ataques.</p>
    {entries.length ? <div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Origem → zona</th><th>Direção</th><th>Qtd.</th></tr></thead><tbody>{entries.map(entry => <tr key={`${entry.origin}-${entry.destination}`}><th>{entry.origin} → {entry.destination}</th><td>{attackDirection(entry.origin, entry.destination) ?? "Não classificado"}</td><td>{entry.count}</td></tr>)}</tbody></table></div> : <p className="obs-empty">Nenhuma trajetória para esta origem.</p>}
  </div>
}
