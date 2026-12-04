"use client"

import { useState } from "react"
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { matchScore, pointSequence, type ScorePoint } from "@/lib/observe-volleyball/scoring"
import { setTarget } from "@/lib/observe-volleyball/sets"
import { Panel } from "./analysis-panels"

const TEAM_COLOR: Record<Side, string> = { A: "#2494e8", B: "#ff8a00" }
const GRID = "#375069"
const AXIS = "#b4c4d1"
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

function SetChart({ match, set, points, adjusted }: { match: ObserveMatch; set: number; points: ScorePoint[]; adjusted: Record<Side, number> }) {
  const [hover, setHover] = useState<number | null>(null)
  const last = points[points.length - 1]
  const point = points[hover ?? points.length - 1] ?? last
  const target = setTarget(match.set_targets, set)
  const leader = Math.max(last.A, last.B)
  const top = leader >= target - 6 ? Math.max(target, leader) : Math.max(leader, 10)
  const isAdjusted = adjusted.A !== last.A || adjusted.B !== last.B
  const reading: Reading = { A: point.A, B: point.B, side: point.side, caption: hover === null && isAdjusted ? "Placar ajustado manualmente" : scorerCaption(match, point) }
  const shown = hover === null && isAdjusted ? { ...reading, A: adjusted.A, B: adjusted.B } : reading
  return <div className="obs-progress-set">
    <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">Set {set}</h4><span className="muted text-xs">Vai a {target} com 2 de diferença · {last.n} pontos disputados</span></div>
    <Readout match={match} reading={shown} />
    <div className="obs-progress-chart" role="img" aria-label={`Evolução do set ${set}: ${match.team_a_name} ${adjusted.A} a ${adjusted.B} ${match.team_b_name}, após ${last.n} pontos disputados`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 4, left: -16 }} onMouseMove={state => setHover(hoveredIndex(state))} onMouseLeave={() => setHover(null)}>
          <CartesianGrid stroke={GRID} strokeDasharray="2 4" />
          <XAxis dataKey="n" type="number" domain={[0, Math.max(last.n, 10)]} allowDecimals={false} tick={{ fill: AXIS, fontSize: 11 }} stroke={GRID} tickLine={false} />
          <YAxis domain={[0, top]} allowDecimals={false} tick={{ fill: AXIS, fontSize: 11 }} stroke={GRID} tickLine={false} />
          {top >= target && <ReferenceLine y={target} stroke={AXIS} strokeDasharray="6 4" label={{ value: `${target}`, fill: AXIS, fontSize: 11, position: "insideTopRight" }} />}
          <Tooltip content={() => null} cursor={{ stroke: "#f6f8fc", strokeDasharray: "3 3" }} />
          <Line dataKey="A" name={match.team_a_name} type="stepAfter" stroke={TEAM_COLOR.A} strokeWidth={3} dot={false} activeDot={{ r: 5, strokeWidth: 0 }} isAnimationActive={false} />
          <Line dataKey="B" name={match.team_b_name} type="stepAfter" stroke={TEAM_COLOR.B} strokeWidth={3} dot={false} activeDot={{ r: 5, strokeWidth: 0 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </div>
}

type LeadRow = { x: number; lead: number; A: number; B: number; side: Side | null; set: number }

function LeadChart({ match, sets }: { match: ObserveMatch; sets: { set: number; points: ScorePoint[] }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const rows: LeadRow[] = [{ x: 0, lead: 0, A: 0, B: 0, side: null, set: sets[0].set }]
  const boundaries: { x: number; set: number }[] = []
  for (const { set, points } of sets) {
    if (rows.length > 1) boundaries.push({ x: rows.length - 1, set })
    for (const point of points.slice(1)) rows.push({ x: rows.length, lead: point.A - point.B, A: point.A, B: point.B, side: point.side, set })
  }
  const span = Math.max(...rows.map(row => Math.abs(row.lead)), 5)
  const row = rows[hover ?? rows.length - 1]
  const reading: Reading = { A: row.A, B: row.B, side: row.side, caption: row.x === 0 ? "Início do jogo" : `Set ${row.set} · ${row.side === "A" ? match.team_a_name : match.team_b_name} pontua` }
  return <div className="obs-progress-set">
    <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">Jogo completo</h4><span className="muted text-xs">Acima de zero, {match.team_a_name} vence o set; abaixo, {match.team_b_name}</span></div>
    <Readout match={match} reading={reading} />
    <div className="obs-progress-chart" role="img" aria-label={`Vantagem de pontos ao longo do jogo, ${rows.length - 1} pontos disputados em ${sets.length} sets`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: -16 }} onMouseMove={state => setHover(hoveredIndex(state))} onMouseLeave={() => setHover(null)}>
          <CartesianGrid stroke={GRID} strokeDasharray="2 4" />
          <XAxis dataKey="x" type="number" domain={[0, Math.max(rows.length - 1, 10)]} allowDecimals={false} tick={{ fill: AXIS, fontSize: 11 }} stroke={GRID} tickLine={false} />
          <YAxis domain={[-span, span]} allowDecimals={false} tickFormatter={value => (value > 0 ? `+${value}` : String(value))} tick={{ fill: AXIS, fontSize: 11 }} stroke={GRID} tickLine={false} />
          <ReferenceLine y={0} stroke={AXIS} />
          {boundaries.map(boundary => <ReferenceLine key={boundary.set} x={boundary.x} stroke={AXIS} strokeDasharray="6 4" label={{ value: `Set ${boundary.set}`, fill: AXIS, fontSize: 11, position: "insideTopLeft" }} />)}
          <Tooltip content={() => null} cursor={{ stroke: "#f6f8fc", strokeDasharray: "3 3" }} />
          <Line dataKey="lead" type="stepAfter" stroke="#f6f8fc" strokeWidth={2} isAnimationActive={false} dot={({ cx, cy, payload, index }: { cx?: number; cy?: number; payload?: LeadRow; index?: number }) => payload?.side && cx !== undefined && cy !== undefined ? <circle key={index} cx={cx} cy={cy} r={2.5} fill={TEAM_COLOR[payload.side]} /> : <g key={index} />} activeDot={{ r: 5, strokeWidth: 0, fill: "#f6f8fc" }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </div>
}

export function ScoreProgression({ match, records, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; setNumber: string }) {
  const actionSets = Array.from(new Set(records.filter(r => r.collector === "action").map(r => r.set_number))).sort((a, b) => a - b)
  const setNumbers = setNumber === "all" ? actionSets : [Number(setNumber)]
  const sets = setNumbers.map(set => ({ set, points: pointSequence(records, set) })).filter(({ points }) => points.length > 1)
  return <Panel title="Evolução do placar">
    <p className="obs-caption">{setNumber === "all" ? "Cada degrau é um ponto marcado. Passe o dedo ou o mouse sobre o gráfico para ver o placar naquele momento." : "Cada degrau é um ponto marcado no set. Passe o dedo ou o mouse sobre o gráfico para ver o placar naquele momento."}</p>
    <div className="flex flex-col gap-5">
      {sets.map(({ set, points }) => <SetChart key={set} match={match} set={set} points={points} adjusted={matchScore(records, set, match.score_adjustments)} />)}
      {setNumber === "all" && sets.length > 0 && <LeadChart match={match} sets={sets} />}
      {!sets.length && <p className="obs-empty">Nenhum ponto registrado.</p>}
    </div>
  </Panel>
}
