"use client"

import { useId, useState } from "react"
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { matchScore, pointSequence, type ScorePoint } from "@/lib/observe-volleyball/scoring"
import { setTarget } from "@/lib/observe-volleyball/sets"
import { Panel } from "./analysis-panels"
import { HUD_TEAM_COLOR as TEAM_COLOR, HudFrame } from "./hud-frame"

function ChartCard({ title, subtitle, status, children }: { title: string; subtitle: string; status: string; children: React.ReactNode }) {
  return <section aria-label={title} className="obs-chart-card">
    <HudFrame>
      <header className="obs-chart-head"><div><h4>{title}</h4><p>{subtitle}</p></div><span>{status}</span></header>
      {children}
    </HudFrame>
  </section>
}

const GRID = "#1e3a5f"
const AXIS = "#64748b"
const digits = (value: number) => String(value).padStart(2, "0")

type Reading = { A: number; B: number; side: Side | null; caption: string }

function Readout({ match, reading }: { match: ObserveMatch; reading: Reading }) {
  return <div className="obs-lcd">
    <span className="obs-lcd-team" style={{ color: TEAM_COLOR.A }}>{match.team_a_name}</span>
    <output className="obs-lcd-digits" aria-label={`${match.team_a_name} ${reading.A} a ${reading.B} ${match.team_b_name}`}><b style={{ color: TEAM_COLOR.A }}>{digits(reading.A)}</b><i aria-hidden="true">:</i><b style={{ color: TEAM_COLOR.B }}>{digits(reading.B)}</b></output>
    <span className="obs-lcd-team" style={{ color: TEAM_COLOR.B }}>{match.team_b_name}</span>
    <small>{reading.caption}</small>
  </div>
}

function hoveredIndex(state: { activeTooltipIndex?: number | string | null } | undefined): number | null {
  if (state?.activeTooltipIndex == null) return null
  const index = Number(state.activeTooltipIndex)
  return Number.isInteger(index) ? index : null
}

function scorerCaption(match: ObserveMatch, point: ScorePoint) {
  return point.n === 0 ? "Início do set" : `Ponto ${point.n} · ${point.side === "A" ? match.team_a_name : match.team_b_name}`
}

function GlowDefs({ id }: { id: string }) {
  return <defs>
    {(["A", "B"] as Side[]).map(side => <linearGradient key={side} id={`${id}-fill-${side}`} x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={TEAM_COLOR[side]} stopOpacity={0.45} /><stop offset="95%" stopColor={TEAM_COLOR[side]} stopOpacity={0.02} /></linearGradient>)}
    <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
  </defs>
}

const axisTick = { fill: AXIS, fontSize: 11, fontFamily: "var(--font-mono), ui-monospace, monospace" }

function SetChart({ match, set, points, adjusted }: { match: ObserveMatch; set: number; points: ScorePoint[]; adjusted: Record<Side, number> }) {
  const id = useId().replace(/:/g, "")
  const [hover, setHover] = useState<number | null>(null)
  const last = points[points.length - 1]
  const point = points[hover ?? points.length - 1] ?? last
  const target = setTarget(match.set_targets, set)
  const leader = Math.max(last.A, last.B)
  const top = leader >= target - 6 ? Math.max(target, leader) : Math.max(leader, 10)
  const isAdjusted = adjusted.A !== last.A || adjusted.B !== last.B
  const reading: Reading = { A: point.A, B: point.B, side: point.side, caption: hover === null && isAdjusted ? "Placar ajustado manualmente" : scorerCaption(match, point) }
  const shown = hover === null && isAdjusted ? { ...reading, A: adjusted.A, B: adjusted.B } : reading
  return <ChartCard title={`Set ${set}`} subtitle={`Vai a ${target} com 2 de diferença`} status={`${last.n} pts`}>
      <Readout match={match} reading={shown} />
      <div className="obs-progress-chart" role="img" aria-label={`Evolução do set ${set}: ${match.team_a_name} ${adjusted.A} a ${adjusted.B} ${match.team_b_name}, após ${last.n} pontos disputados`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 10, right: 12, bottom: 4, left: -16 }} onMouseMove={state => setHover(hoveredIndex(state))} onMouseLeave={() => setHover(null)}>
            <GlowDefs id={id} />
            <CartesianGrid stroke={GRID} strokeDasharray="2 6" strokeOpacity={0.8} />
            <XAxis dataKey="n" type="number" domain={[0, Math.max(last.n, 10)]} allowDecimals={false} tick={axisTick} stroke={GRID} tickLine={false} />
            <YAxis domain={[0, top]} allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
            {top >= target && <ReferenceLine y={target} stroke="#94a3b8" strokeDasharray="6 4" strokeOpacity={0.7} label={{ value: `${target}`, fill: "#94a3b8", fontSize: 11, position: "insideTopRight" }} />}
            <Tooltip content={() => null} cursor={{ stroke: "#475569", strokeWidth: 1 }} />
            {(["A", "B"] as Side[]).map(side => <Area key={side} dataKey={side} name={side === "A" ? match.team_a_name : match.team_b_name} type="stepAfter" stroke={TEAM_COLOR[side]} strokeWidth={3} fill={`url(#${id}-fill-${side})`} style={{ filter: `url(#${id}-glow)` }} dot={false} activeDot={{ r: 6, fill: TEAM_COLOR[side], stroke: "#0f172a", strokeWidth: 2 }} isAnimationActive={false} />)}
          </AreaChart>
        </ResponsiveContainer>
      </div>
  </ChartCard>
}

type LeadRow = { x: number; lead: number; up: number; down: number; A: number; B: number; side: Side | null; set: number }

function LeadChart({ match, sets }: { match: ObserveMatch; sets: { set: number; points: ScorePoint[] }[] }) {
  const id = useId().replace(/:/g, "")
  const [hover, setHover] = useState<number | null>(null)
  const makeRow = (x: number, A: number, B: number, side: Side | null, set: number): LeadRow => ({ x, lead: A - B, up: Math.max(A - B, 0), down: Math.min(A - B, 0), A, B, side, set })
  const rows: LeadRow[] = [makeRow(0, 0, 0, null, sets[0].set)]
  const boundaries: { x: number; set: number }[] = []
  for (const { set, points } of sets) {
    if (rows.length > 1) boundaries.push({ x: rows.length - 1, set })
    for (const point of points.slice(1)) rows.push(makeRow(rows.length, point.A, point.B, point.side, set))
  }
  const span = Math.max(...rows.map(row => Math.abs(row.lead)), 5)
  const row = rows[hover ?? rows.length - 1]
  const reading: Reading = { A: row.A, B: row.B, side: row.side, caption: row.x === 0 ? "Início do jogo" : `Set ${row.set} · ${row.side === "A" ? match.team_a_name : match.team_b_name} pontua` }
  return <ChartCard title="Jogo completo" subtitle={`Acima de zero, ${match.team_a_name} vence o set; abaixo, ${match.team_b_name}`} status={`${rows.length - 1} pts`}>
      <Readout match={match} reading={reading} />
      <div className="obs-progress-chart" role="img" aria-label={`Vantagem de pontos ao longo do jogo, ${rows.length - 1} pontos disputados em ${sets.length} sets`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 10, right: 12, bottom: 4, left: -16 }} onMouseMove={state => setHover(hoveredIndex(state))} onMouseLeave={() => setHover(null)}>
            <GlowDefs id={id} />
            <CartesianGrid stroke={GRID} strokeDasharray="2 6" strokeOpacity={0.8} />
            <XAxis dataKey="x" type="number" domain={[0, Math.max(rows.length - 1, 10)]} allowDecimals={false} tick={axisTick} stroke={GRID} tickLine={false} />
            <YAxis domain={[-span, span]} allowDecimals={false} tickFormatter={value => (value > 0 ? `+${value}` : String(value))} tick={axisTick} axisLine={false} tickLine={false} />
            <ReferenceLine y={0} stroke="#94a3b8" strokeOpacity={0.8} />
            {boundaries.map(boundary => <ReferenceLine key={boundary.set} x={boundary.x} stroke="#94a3b8" strokeDasharray="6 4" strokeOpacity={0.7} label={{ value: `Set ${boundary.set}`, fill: "#94a3b8", fontSize: 11, position: "insideTopLeft" }} />)}
            <Tooltip content={() => null} cursor={{ stroke: "#475569", strokeWidth: 1 }} />
            <Area dataKey="up" type="stepAfter" stroke={TEAM_COLOR.A} strokeWidth={3} fill={`url(#${id}-fill-A)`} style={{ filter: `url(#${id}-glow)` }} dot={false} activeDot={false} isAnimationActive={false} />
            <Area dataKey="down" type="stepAfter" stroke={TEAM_COLOR.B} strokeWidth={3} fill={`url(#${id}-fill-B)`} style={{ filter: `url(#${id}-glow)` }} dot={false} activeDot={false} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
  </ChartCard>
}

export function ScoreProgression({ match, records, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; setNumber: string }) {
  const actionSets = Array.from(new Set(records.filter(r => r.collector === "action").map(r => r.set_number))).sort((a, b) => a - b)
  const setNumbers = setNumber === "all" ? actionSets : [Number(setNumber)]
  const sets = setNumbers.map(set => ({ set, points: pointSequence(records, set) })).filter(({ points }) => points.length > 1)
  return <Panel title="Evolução do placar">
    <p className="obs-caption">{setNumber === "all" ? "Cada degrau é um ponto marcado. Passe o dedo ou o mouse sobre o gráfico para ver o placar naquele momento." : "Cada degrau é um ponto marcado no set. Passe o dedo ou o mouse sobre o gráfico para ver o placar naquele momento."}</p>
    <div className="obs-chart-row">
      {sets.map(({ set, points }) => <SetChart key={set} match={match} set={set} points={points} adjusted={matchScore(records, set, match.score_adjustments)} />)}
      {setNumber === "all" && sets.length > 0 && <LeadChart match={match} sets={sets} />}
      {!sets.length && <p className="obs-empty">Nenhum ponto registrado.</p>}
    </div>
  </Panel>
}
