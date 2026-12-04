import type { ReactNode } from "react"
import type { TeamConfig } from "@/lib/video-scout/match"
import type { ObserveRecord } from "@/lib/observe-volleyball/data"
import { destinationZones } from "@/lib/observe-volleyball/attack-directions"
import { athleteSheetGroups, athleteSheetLegend, buildAthleteSheet, chartColors, type Gauge as GaugeData, type Row } from "@/lib/observe-volleyball/report"

export function Card({ title, icon, className = "", children }: { title: string; icon?: ReactNode; className?: string; children: ReactNode }) {
  return <section className={`obs-rpt-card ${className}`}><h3>{icon}{title}</h3>{children}</section>
}

export function Band({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return <section className="obs-rpt-band"><h3>{icon}{title}</h3><div className="obs-rpt-band-grid">{children}</div></section>
}

export function Mini({ title, children }: { title: string; children: ReactNode }) {
  return <div className="obs-rpt-mini"><h4>{title}</h4>{children}</div>
}

export function Gauge({ pct, label, detail }: GaugeData) {
  const radius = 34
  const circumference = 2 * Math.PI * radius
  return <div className="obs-rpt-gauge">
    <svg viewBox="0 0 90 90" role="img" aria-label={`${label}: ${pct}%`}>
      <circle cx="45" cy="45" r={radius} className="track" />
      <circle cx="45" cy="45" r={radius} className="arc" strokeDasharray={`${(circumference * pct) / 100} ${circumference}`} transform="rotate(-90 45 45)" />
      <text x="45" y="51" textAnchor="middle">{pct}%</text>
    </svg>
    <strong>{label}</strong>
    <span>{detail}</span>
  </div>
}

export function Donut({ segments, total, caption }: { segments: Array<{ value: number; color: string }>; total: number; caption: string }) {
  const sum = segments.reduce((acc, s) => acc + s.value, 0)
  let cursor = 0
  const stops = sum
    ? segments.map(s => { const from = cursor; cursor += (s.value / sum) * 100; return `${s.color} ${from}% ${cursor}%` }).join(", ")
    : "#dfe5ee 0 100%"
  return <div className="obs-rpt-donut" style={{ background: `conic-gradient(${stops})` }} role="img" aria-label={`${caption}: ${total}`}>
    <div><span>{caption}</span><strong>{total}</strong></div>
  </div>
}

export const donutColors = chartColors

export function DataTable({ head, rows, foot }: { head: string[]; rows: Array<Array<string | number>>; foot?: Array<string | number> }) {
  return <table>
    <thead><tr>{head.map((h, i) => <th key={h} className={i > 0 ? "num" : ""} scope="col">{h}</th>)}</tr></thead>
    <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, i) => i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i} className="num">{cell}</td>)}</tr>)}</tbody>
    {foot && <tfoot><tr>{foot.map((cell, i) => i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i} className="num">{cell}</td>)}</tr></tfoot>}
  </table>
}

export function rowsToTable(rows: Row[], keyLabel: string, total = rows.reduce((sum, r) => sum + r.count, 0)) {
  return <DataTable head={[keyLabel, "Qtd.", "%"]} rows={rows.map(r => [r.label, r.count, `${r.pct}%`])} foot={["Total", total, total ? "100%" : "0%"]} />
}

export function ZoneHeat({ zones, total, label }: { zones: Record<number, number>; total: number; label: string }) {
  const max = Math.max(1, ...Object.values(zones))
  return <div className="obs-rpt-heat" role="group" aria-label={label}>
    {destinationZones.map(zone => {
      const count = zones[zone] ?? 0
      return <div key={zone} style={{ background: `rgba(255, 106, 19, ${count ? 0.14 + (count / max) * 0.7 : 0.05})` }} title={`Zona ${zone}: ${count}`}>
        <strong>{zone}</strong><small>{total ? `${Math.round((count / total) * 100)}%` : "0%"}</small>
      </div>
    })}
  </div>
}

export function SettingCourt({ byKey, total }: { byKey: Record<string, number>; total: number }) {
  const cell = (zone: number, key?: string) => <div key={zone}>
    <b>{zone}</b>
    {key && <span><i>{key}</i>{total ? `${Math.round((byKey[key] / total) * 100)}%` : "0%"}</span>}
  </div>
  return <div className="obs-rpt-setcourt" role="img" aria-label="Distribuição do levantamento por zona">
    <em>REDE</em>
    {cell(4, "P")}{cell(3, "M")}{cell(2, "O")}{cell(5)}{cell(6, "F")}{cell(1, "S")}
  </div>
}

export function EvolutionChart({ points, teamName, opponentName }: { points: Array<{ set: number; team: number; opponent: number }>; teamName: string; opponentName: string }) {
  const width = 300
  const height = 150
  const left = 34
  const bottom = 24
  const top = 8
  const x = (index: number) => (points.length === 1 ? (width + left) / 2 : left + (index * (width - left - 14)) / (points.length - 1))
  const y = (value: number) => top + ((100 - value) / 100) * (height - top - bottom)
  const line = (key: "team" | "opponent") => points.map((p, i) => `${x(i)},${y(p[key])}`).join(" ")
  return <div>
    <svg viewBox={`0 0 ${width} ${height}`} className="obs-rpt-evo" role="img" aria-label="Aproveitamento por set">
      {[0, 20, 40, 60, 80, 100].map(v => <g key={v}><line x1={left} x2={width - 8} y1={y(v)} y2={y(v)} /><text x={left - 5} y={y(v) + 3} textAnchor="end">{v}%</text></g>)}
      {points.length > 1 && <polyline points={line("opponent")} className="opp" />}
      {points.length > 1 && <polyline points={line("team")} className="team" />}
      {points.map((p, i) => <g key={p.set}><circle cx={x(i)} cy={y(p.opponent)} r="3.4" className="opp-dot" /><circle cx={x(i)} cy={y(p.team)} r="3.4" className="team-dot" /><text x={x(i)} y={height - 7} textAnchor="middle">Set {p.set}</text></g>)}
    </svg>
    <p className="obs-rpt-legend"><span><i className="team-key" />{teamName}</span><span><i className="opp-key" />{opponentName}</span></p>
  </div>
}

export function AthleteSheet({ team, actions }: { team: TeamConfig; actions: ObserveRecord[] }) {
  const { rows, totals, totalTgp } = buildAthleteSheet(team, actions)
  return <div className="obs-rpt-sheet">
    <table>
      <thead>
        <tr><th rowSpan={2} scope="col">Atleta</th>{athleteSheetGroups.map(g => <th key={g.label} colSpan={g.columns.length} scope="colgroup" className="group">{g.label}</th>)}</tr>
        <tr>{athleteSheetGroups.flatMap(g => g.columns.map((c, i) => <th key={`${g.label}-${i}`} scope="col" className="num">{c}</th>))}</tr>
      </thead>
      <tbody>{rows.map(row => <tr key={row.id}><th scope="row">{row.name}</th>{row.values.map((v, i) => <td key={i} className="num">{v}</td>)}<td className="num"><b>{row.tgp}</b></td></tr>)}</tbody>
      <tfoot><tr><th scope="row">Equipe</th>{totals.map((v, i) => <td key={i} className="num">{v}</td>)}<td className="num">{totalTgp}</td></tr></tfoot>
    </table>
    <p>{athleteSheetLegend}</p>
  </div>
}
