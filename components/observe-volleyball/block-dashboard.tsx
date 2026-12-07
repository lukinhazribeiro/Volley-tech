"use client"

import { useId } from "react"
import { Activity, ListOrdered, Shield } from "lucide-react"
import type { ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { blockSummary, buildSetTimeline, setsWithPoints, type Run, type SetTimeline } from "@/lib/observe-volleyball/block-analysis"
import { Panel } from "./analysis-panels"
import { HUD_TEAM_COLOR as COLOR } from "./hud-frame"
import "./block-dashboard.css"

const W = 800
const H = 330
const PLOT = { left: 52, right: 780, top: 24, bottom: 270 }
const ordinal = (n: number) => `${n}º`

function SetEvolutionChart({ match, timeline }: { match: ObserveMatch; timeline: SetTimeline }) {
  const id = useId().replace(/:/g, "")
  const { diffs, runs, points } = timeline
  const names: Record<Side, string> = { A: match.team_a_name, B: match.team_b_name }
  const steps = diffs.length - 1
  const xMax = Math.max(10, Math.ceil(steps / 5) * 5)
  const widest = Math.max(...diffs.map(Math.abs), 4)
  const span = Math.ceil(widest / 2) * 2 + 2
  const px = (i: number) => PLOT.left + (i / xMax) * (PLOT.right - PLOT.left)
  const py = (d: number) => PLOT.top + ((span - d) / (2 * span)) * (PLOT.bottom - PLOT.top)
  const zero = py(0)
  const line = diffs.map((d, i) => `${i ? "L" : "M"}${px(i).toFixed(1)},${py(d).toFixed(1)}`).join(" ")
  const area = `${line} L${px(steps).toFixed(1)},${zero.toFixed(1)} L${px(0).toFixed(1)},${zero.toFixed(1)} Z`
  const yTicks = Array.from({ length: span + 1 }, (_, i) => span - i * 1).filter(v => v % 2 === 0)
  const xTicks = Array.from({ length: xMax / 5 + 1 }, (_, i) => i * 5)
  const last = diffs[steps]

  const chosen: Array<Run & { x: number }> = []
  for (const run of [...runs].sort((a, b) => b.length - a.length)) {
    const x = (px(run.from - 1) + px(run.to)) / 2
    if (chosen.filter(c => c.side === run.side).length >= 3 || chosen.some(c => c.side === run.side && Math.abs(c.x - x) < 170)) continue
    chosen.push({ ...run, x })
  }

  return <svg className="obs-blk-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Evolução do placar do set ${timeline.set}: ${names.A} ${timeline.score.A} a ${timeline.score.B} ${names.B}. ${runs.length ? `Maiores sequências: ${runs.slice().sort((a, b) => b.length - a.length).slice(0, 3).map(r => `${names[r.side]} ${r.length} pontos`).join(", ")}.` : "Sem sequências de 3 pontos ou mais."}`}>
    <defs>
      <clipPath id={`${id}-up`}><rect x={0} y={0} width={W} height={zero} /></clipPath>
      <clipPath id={`${id}-down`}><rect x={0} y={zero} width={W} height={H - zero} /></clipPath>
      <linearGradient id={`${id}-fa`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLOR.A} stopOpacity="0.55" /><stop offset="100%" stopColor={COLOR.A} stopOpacity="0.05" /></linearGradient>
      <linearGradient id={`${id}-fb`} x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor={COLOR.B} stopOpacity="0.6" /><stop offset="100%" stopColor={COLOR.B} stopOpacity="0.05" /></linearGradient>
    </defs>
    {yTicks.map(v => <g key={v}><line x1={PLOT.left} x2={PLOT.right} y1={py(v)} y2={py(v)} className={v === 0 ? "zero" : "grid"} /><text x={PLOT.left - 8} y={py(v) + 4} textAnchor="end" className="tick">{v > 0 ? `+${v}` : v}</text></g>)}
    {xTicks.map(v => <g key={v}><line x1={px(v)} x2={px(v)} y1={PLOT.top} y2={PLOT.bottom} className="grid v" /><text x={px(v)} y={PLOT.bottom + 18} textAnchor="middle" className="tick">{v}</text></g>)}
    <text x={(PLOT.left + PLOT.right) / 2} y={H - 8} textAnchor="middle" className="axis">Pontos do set</text>
    <path d={area} fill={`url(#${id}-fa)`} clipPath={`url(#${id}-up)`} />
    <path d={area} fill={`url(#${id}-fb)`} clipPath={`url(#${id}-down)`} />
    <path d={line} fill="none" stroke={COLOR.A} strokeWidth={3} strokeLinejoin="round" clipPath={`url(#${id}-up)`} />
    <path d={line} fill="none" stroke={COLOR.B} strokeWidth={3} strokeLinejoin="round" clipPath={`url(#${id}-down)`} />
    {points.filter(point => point.skill === "bloqueio" && point.kind === "ponto").map(point => <circle key={point.n} cx={px(point.n)} cy={py(point.diff)} r={4.5} className="block-dot" />)}
    {chosen.map(run => {
      const range = diffs.slice(run.from - 1, run.to + 1)
      const above = run.side === "A"
      const edge = above ? Math.min(...range.map(py)) - 8 : Math.max(...range.map(py)) + 8
      const x1 = px(run.from - 1)
      const x2 = px(run.to)
      const boxW = 150
      const boxH = 34
      const bx = Math.min(Math.max(run.x - boxW / 2, PLOT.left), PLOT.right - boxW)
      const by = above ? Math.max(2, edge - 12 - boxH) : Math.min(H - 30 - boxH, edge + 12)
      const tick = above ? 6 : -6
      return <g key={`${run.side}-${run.from}`}>
        <path d={`M${x1},${edge + tick} V${edge} H${x2} V${edge + tick}`} fill="none" stroke={COLOR[run.side]} strokeWidth={2} strokeLinecap="round" />
        <line x1={run.x} x2={run.x} y1={edge} y2={above ? by + boxH : by} stroke={COLOR[run.side]} strokeWidth={1.5} />
        <rect x={bx} y={by} width={boxW} height={boxH} rx={7} className="callout" stroke={COLOR[run.side]} />
        <text x={bx + boxW / 2} y={by + 14} textAnchor="middle" className="callout-title">Sequência {names[run.side].length > 14 ? `${names[run.side].slice(0, 13)}…` : names[run.side]}</text>
        <text x={bx + boxW / 2} y={by + 28} textAnchor="middle" className="callout-sub">{run.length} pontos</text>
      </g>
    })}
    {steps > 0 && <g>
      <circle cx={px(steps)} cy={py(last)} r={6} fill="#fff" stroke={last >= 0 ? COLOR.A : COLOR.B} strokeWidth={3} />
      <rect x={px(steps) - 22} y={py(last) + (last >= 0 ? -34 : 10)} width={44} height={24} rx={8} fill={last === 0 ? "#94a3b8" : last > 0 ? COLOR.A : COLOR.B} />
      <text x={px(steps)} y={py(last) + (last >= 0 ? -17 : 27)} textAnchor="middle" className="final">{last > 0 ? `+${last}` : last}</text>
    </g>}
  </svg>
}

function ScoreChips({ match, timeline }: { match: ObserveMatch; timeline: SetTimeline }) {
  return <ol className="obs-blk-chips" aria-label={`Sequência de pontuação do set ${timeline.set}`}>
    {timeline.points.map(point => {
      const blocked = point.skill === "bloqueio" && point.kind === "ponto"
      return <li key={point.n} className={`${point.winner === "A" ? "a" : "b"} ${blocked ? "blk" : ""}`} title={`Ponto ${point.n}: ${point.winner === "A" ? match.team_a_name : match.team_b_name}${blocked ? " (bloqueio)" : point.kind === "erro" ? " (erro do adversário)" : ""}`}>
        <span className="sr-only">{point.winner === "A" ? match.team_a_name : match.team_b_name}: </span>{point.n}
      </li>
    })}
  </ol>
}

function SetSection({ match, timeline }: { match: ObserveMatch; timeline: SetTimeline }) {
  const { score } = timeline
  return <div className="obs-blk-set">
    <section className="obs-blk-card" aria-label={`Evolução do placar do ${ordinal(timeline.set)} set`}>
      <header>
        <Activity size={30} aria-hidden="true" />
        <div><h4>Evolução do Placar – {ordinal(timeline.set)} Set</h4><p>Diferença de pontos ({match.team_a_name} – {match.team_b_name})</p></div>
        <ul className="obs-blk-legend"><li><i style={{ background: COLOR.A }} />{match.team_a_name}</li><li><i style={{ background: COLOR.B }} />{match.team_b_name}</li></ul>
      </header>
      <SetEvolutionChart match={match} timeline={timeline} />
    </section>
    <section className="obs-blk-card" aria-label={`Sequência de pontuação do ${ordinal(timeline.set)} set`}>
      <header>
        <ListOrdered size={30} aria-hidden="true" />
        <div><h4>Sequência de Pontuação – {ordinal(timeline.set)} Set</h4></div>
        <ul className="obs-blk-legend"><li><i style={{ background: COLOR.A }} />{match.team_a_name} ({score.A})</li><li><i style={{ background: COLOR.B }} />{match.team_b_name} ({score.B})</li><li><i className="ring" />Ponto de bloqueio</li></ul>
      </header>
      <ScoreChips match={match} timeline={timeline} />
    </section>
  </div>
}

function SummaryTable({ match, records, sets }: { match: ObserveMatch; records: ObserveRecord[]; sets: SetTimeline[] }) {
  const sides: Side[] = ["A", "B"]
  const names: Record<Side, string> = { A: match.team_a_name, B: match.team_b_name }
  const longest = (timeline: SetTimeline, side: Side) => Math.max(0, ...timeline.runs.filter(run => run.side === side).map(run => run.length))
  return <div className="obs-blk-summary">
    <div className="obs-blk-kpis">{sides.map(side => {
      const total = blockSummary(records, side)
      return <section key={side} className="obs-blk-kpi" style={{ borderColor: COLOR[side] }} aria-label={`Bloqueio de ${names[side]}`}>
        <h4><Shield size={18} aria-hidden="true" style={{ color: COLOR[side] }} />{names[side]}</h4>
        <dl><div><dt>Bloqueios</dt><dd>{total.total}</dd></div><div><dt>Pontos</dt><dd>{total.pointsFromBlock}</dd></div><div><dt>Bloqueio certo</dt><dd>{total.certo}</dd></div><div><dt>Erros</dt><dd>{total.erro}</dd></div><div><dt>% dos pontos</dt><dd>{total.share}%</dd></div></dl>
      </section>
    })}</div>
    <div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Set</th><th>Placar</th><th>Pontos de bloqueio {names.A}</th><th>Pontos de bloqueio {names.B}</th><th>Maior sequência {names.A}</th><th>Maior sequência {names.B}</th><th>Maior vantagem {names.A}</th><th>Maior vantagem {names.B}</th></tr></thead>
      <tbody>{sets.map(timeline => <tr key={timeline.set}><td>{timeline.set}</td><td>{timeline.score.A} × {timeline.score.B}</td><td>{blockSummary(records, "A", timeline.set).pointsFromBlock}</td><td>{blockSummary(records, "B", timeline.set).pointsFromBlock}</td><td>{longest(timeline, "A")}</td><td>{longest(timeline, "B")}</td><td>+{timeline.maxLead.A}</td><td>+{timeline.maxLead.B}</td></tr>)}</tbody></table></div>
  </div>
}

export function BlockDashboard({ match, records, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; setNumber: string }) {
  const available = setsWithPoints(records)
  const selected = setNumber === "all" ? available : available.filter(set => set === Number(setNumber))
  const timelines = selected.map(set => buildSetTimeline(records, set)).filter(timeline => timeline.points.length > 0)
  return <Panel title="Bloqueio e controle do jogo">
    <p className="obs-caption">Acima da linha de zero a equipe {match.team_a_name} está na frente; abaixo, {match.team_b_name}. As chaves marcam sequências de 3 pontos seguidos ou mais, o período em que uma equipe controla o set. Pontos de bloqueio aparecem com anel no gráfico e na sequência.</p>
    {timelines.length ? <>
      <SummaryTable match={match} records={records} sets={timelines} />
      {timelines.map(timeline => <SetSection key={timeline.set} match={match} timeline={timeline} />)}
    </> : <p className="obs-empty">Nenhum ponto registrado.</p>}
  </Panel>
}
