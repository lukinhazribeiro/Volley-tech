"use client"

import type { ComponentType, ReactNode } from "react"
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { CheckCircle2 } from "lucide-react"
import type { ObserveMatch, ObserveRecord } from "@/lib/observe-volleyball/data"
import { matchDuration } from "@/lib/observe-volleyball/report"
import type { PositionRow, SetLinePoint } from "@/lib/observe-volleyball/skill-dashboards"
import "./skill-dash.css"

type IconType = ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" | "false" }>
type Series = ReadonlyArray<{ key: string; label: string; color: string }>

export function DashHeader({ title, match, records, teamName, setNumber }: { title: string; match: ObserveMatch; records: ObserveRecord[]; teamName: string; setNumber: string }) {
  const sets = new Set(records.filter(r => r.collector === "action").map(r => r.set_number)).size
  return <header className="obs-dash-header">
    <div className="obs-dash-title"><span>Observe Volleyball</span><h2>{title}</h2></div>
    <ul className="obs-dash-info" aria-label="Informações do jogo">
      <li><b>Jogo:</b> {match.team_a_name} x {match.team_b_name}</li>
      <li><b>Equipe:</b> {teamName}</li>
      <li><b>Sets:</b> {setNumber === "all" ? sets : `${setNumber} (filtro)`}</li>
      <li><b>Duração:</b> {matchDuration(match)}</li>
    </ul>
  </header>
}

export function DashPanel({ title, subtitle, icon: Icon, className = "", children }: { title: string; subtitle?: string; icon: IconType; className?: string; children: ReactNode }) {
  return <section className={`obs-dash-panel ${className}`}>
    <h3><Icon size={20} aria-hidden="true" /><span>{title}{subtitle && <small> {subtitle}</small>}</span></h3>
    {children}
  </section>
}

export function Donut({ slices, total, caption }: { slices: Array<{ value: number; color: string; label: string }>; total: number; caption: string }) {
  const radius = 42
  const circumference = 2 * Math.PI * radius
  const sum = slices.reduce((s, x) => s + x.value, 0)
  let offset = 0
  return <div className="obs-donut" role="img" aria-label={`${caption}: ${total}. ${slices.map(s => `${s.label} ${s.value}`).join(", ")}`}>
    <svg viewBox="0 0 120 120">
      <circle cx="60" cy="60" r={radius} fill="none" stroke="#173654" strokeWidth="17" />
      {sum > 0 && slices.filter(s => s.value > 0).map(s => {
        const length = (s.value / sum) * circumference
        const circle = <circle key={s.label} cx="60" cy="60" r={radius} fill="none" stroke={s.color} strokeWidth="17" strokeDasharray={`${Math.max(0, length - 1.5)} ${circumference}`} strokeDashoffset={-offset} transform="rotate(-90 60 60)" />
        offset += length
        return circle
      })}
    </svg>
    <div><span>Total</span><strong>{total}</strong><small>{caption}</small></div>
  </div>
}

export function Legend({ rows }: { rows: Array<{ label: string; color: string; count: number; pct: number }> }) {
  return <ul className="obs-dash-legend">{rows.map(r => <li key={r.label}><i style={{ background: r.color }} aria-hidden="true" /><span>{r.label}</span><b>{r.count}</b><em>{r.pct}%</em></li>)}</ul>
}

export function SetLines({ data, series }: { data: SetLinePoint[]; series: Series }) {
  if (!data.length) return <p className="obs-empty">Nenhum registro para exibir por set.</p>
  return <div className="obs-dash-lines">
    <div className="obs-dash-linechart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="#1e3a5f" strokeDasharray="3 3" />
          <XAxis dataKey="name" stroke="#64748b" tick={{ fill: "#b4c4d1", fontSize: 11 }} />
          <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickFormatter={v => `${v}%`} stroke="#64748b" tick={{ fill: "#b4c4d1", fontSize: 11 }} />
          <Tooltip formatter={(value, name) => [`${value}%`, String(name)]} contentStyle={{ background: "#061629", border: "1px solid #375069", borderRadius: 8, fontSize: 12 }} labelStyle={{ color: "#f6f8fc" }} />
          {series.map(s => <Line key={s.key} name={s.label} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2.5} dot={{ r: 3.5, fill: s.color, strokeWidth: 0 }} isAnimationActive={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
    <ul className="obs-dash-legend compact">{series.map(s => <li key={s.key}><i style={{ background: s.color }} aria-hidden="true" /><span>{s.label}</span></li>)}</ul>
  </div>
}

export function PositionBars({ rows, label = "Distribuição por posição" }: { rows: Array<PositionRow & { errors?: number }>; label?: string }) {
  const max = Math.max(1, ...rows.map(r => r.count))
  return <div className="obs-dash-bars" role="img" aria-label={`${label}: ${rows.map(r => `${r.position} ${r.pct}%`).join(", ")}`}>
    {rows.map(r => <div key={r.position}>
      <b>{r.count ? `${r.pct}%` : "—"}</b>
      <div><i style={{ height: `${(r.count / max) * 100}%` }} /></div>
      <span>{r.position}</span>
    </div>)}
  </div>
}

export function Insights({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="obs-empty">{empty}</p>
  return <ul className="obs-dash-insights">{items.map(text => <li key={text}><CheckCircle2 size={17} aria-hidden="true" /><span>{text}</span></li>)}</ul>
}

export function KpiBar({ items }: { items: Array<{ label: string; value: string | number; icon: IconType }> }) {
  return <div className="obs-dash-kpis">{items.map(({ label, value, icon: Icon }) => <div key={label}><Icon size={30} aria-hidden="true" /><span>{label}</span><strong>{value}</strong></div>)}</div>
}
