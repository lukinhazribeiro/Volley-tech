"use client"

import { useMemo } from "react"
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { TrendingUp } from "lucide-react"
import {
  type Play,
  type Team,
  type TeamNames,
  positionLabels,
  attackTypeLabels,
  noSetReasonLabels,
  getScoringTeam,
  getSetScore,
  playSet,
} from "@/lib/attack/volley-stats"

const TEAM_COLOR: Record<Team, string> = { A: "#2f8bff", B: "#ff8a00" }

type ResultKey = "ponto" | "certo" | "erro" | "bloqueado" | "rebote"

const RESULT_STYLES: Record<ResultKey, { label: string; dot: string; pill: string }> = {
  ponto: { label: "Ponto", dot: "#22c55e", pill: "border-green-400/60 text-green-300" },
  certo: { label: "Certo", dot: "#3b82f6", pill: "border-sky-400/70 text-sky-300" },
  erro: { label: "Erro", dot: "#ef4444", pill: "border-red-400/60 text-red-300" },
  bloqueado: { label: "Bloqueado", dot: "#a855f7", pill: "border-purple-400/60 text-purple-300" },
  rebote: { label: "Rebote", dot: "#14b8c8", pill: "border-teal-300/60 text-teal-200" },
}

export function playSummary(play: Play): string {
  if (play.status === "sem_sequencia") {
    return play.noSetReason ? noSetReasonLabels[play.noSetReason] : "Sem sequência"
  }
  if (play.origin) {
    return [play.origin, play.direction ?? (play.attackType ? attackTypeLabels[play.attackType] : null)]
      .filter(Boolean)
      .join(" → ")
  }
  const parts: string[] = []
  if (play.position) parts.push(positionLabels[play.position])
  if (play.attackType) parts.push(attackTypeLabels[play.attackType])
  return parts.join(" → ") || "Levantamento"
}

export function resultKey(play: Play): ResultKey {
  if (play.status === "sem_sequencia") {
    if (play.noSetReason === "erro_saque_adversario") return "ponto"
    if (play.noSetReason === "erro_levantamento" || play.noSetReason === "erro_passe") return "erro"
    return "certo"
  }
  if (play.rebound) return "rebote"
  if (play.attackType === "bloqueado") return "bloqueado"
  return play.result ?? "certo"
}

interface ChartPoint {
  index: number
  diff: number
  A: number
  B: number
  team: Team
  summary: string
  result: ResultKey
}

export function LastPlaysPanel({
  plays,
  teamNames,
  setNumber = 1,
  variant = "scores",
}: {
  /** Jogadas da mais recente para a mais antiga. */
  plays: Play[]
  teamNames: TeamNames
  setNumber?: number
  variant?: "legend" | "scores"
}) {
  const setPlays = useMemo(() => plays.filter((p) => playSet(p) === setNumber), [plays, setNumber])

  const chartData = useMemo<ChartPoint[]>(() => {
    const chronological = [...setPlays].reverse()
    let a = 0
    let b = 0
    const points = chronological.map((play, i) => {
      const scorer = getScoringTeam(play)
      if (scorer === "A") a++
      else if (scorer === "B") b++
      return {
        index: i + 1,
        diff: a - b,
        A: a,
        B: b,
        team: play.team,
        summary: playSummary(play),
        result: resultKey(play),
      }
    })
    return points.slice(-24)
  }, [setPlays])

  const score = getSetScore(plays, setNumber)
  const lastByTeam = (team: Team) => setPlays.filter((p) => p.team === team).slice(0, 4)

  const diffs = chartData.map((d) => d.diff)
  const dataMax = Math.max(0, ...diffs)
  const dataMin = Math.min(0, ...diffs)
  const extent = Math.max(6, Math.ceil(Math.max(dataMax, -dataMin) / 2) * 2)
  const step = extent > 12 ? 4 : 2
  const ticks: number[] = []
  for (let v = -extent; v <= extent; v += step) ticks.push(v)

  const fillOffset = dataMax === dataMin ? 0.5 : dataMax / (dataMax - dataMin)
  const lineMax = Math.max(...diffs, 0)
  const lineMin = Math.min(...diffs, 0)
  const strokeOffset = diffs.length === 0 || lineMax === lineMin ? 0.5 : lineMax / (lineMax - lineMin)

  return (
    <section className="atk-panel p-4" aria-label="Momentum das jogadas">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <TrendingUp className="mt-0.5 size-7 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />
          <div>
            <h3 className="text-lg font-bold leading-tight text-balance">Momentum das Jogadas</h3>
            <p className="text-xs text-[var(--atk-muted)] text-pretty">
              {variant === "legend"
                ? "Evolução do desempenho e dominância da partida"
                : `Pontos acumulados nas últimas ${chartData.length} ${chartData.length === 1 ? "jogada" : "jogadas"}`}
            </p>
          </div>
        </div>

        {variant === "legend" ? (
          <div className="flex gap-2">
            {(["A", "B"] as Team[]).map((team) => (
              <span
                key={team}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
                style={{ borderColor: TEAM_COLOR[team] }}
              >
                <span className="size-2.5 rounded-full" style={{ backgroundColor: TEAM_COLOR[team] }} />
                {teamNames[team]}
              </span>
            ))}
          </div>
        ) : (
          <div className="flex items-stretch gap-2 text-center">
            <div className="rounded-xl border px-3 py-1" style={{ borderColor: TEAM_COLOR.A }}>
              <p className="max-w-24 truncate text-[11px] font-semibold" style={{ color: TEAM_COLOR.A }}>
                {teamNames.A}
              </p>
              <p className="text-xl font-extrabold leading-tight tabular-nums">
                {score.A} <span className="text-xs font-bold">pts</span>
              </p>
            </div>
            <div className="flex flex-col items-center justify-center">
              <span className="text-[11px] font-bold tracking-wide">SET {setNumber}</span>
              <span className="rounded-full border border-[var(--atk-muted)]/60 px-2 text-xs font-semibold tabular-nums">
                {score.A} – {score.B}
              </span>
            </div>
            <div className="rounded-xl border px-3 py-1" style={{ borderColor: TEAM_COLOR.B }}>
              <p className="max-w-24 truncate text-[11px] font-semibold" style={{ color: TEAM_COLOR.B }}>
                {teamNames.B}
              </p>
              <p className="text-xl font-extrabold leading-tight tabular-nums">
                {score.B} <span className="text-xs font-bold">pts</span>
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="relative h-56 w-full rounded-xl border border-[rgba(47,123,255,0.45)] bg-[rgba(3,9,24,0.75)] p-2">
        {chartData.length === 0 && (
          <p className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-6 text-center text-sm text-[var(--atk-muted)]">
            As jogadas registradas aparecerão aqui em tempo real.
          </p>
        )}
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 14, right: 14, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="atkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={TEAM_COLOR.A} stopOpacity={0.75} />
                <stop offset={fillOffset} stopColor={TEAM_COLOR.A} stopOpacity={0.08} />
                <stop offset={fillOffset} stopColor={TEAM_COLOR.B} stopOpacity={0.08} />
                <stop offset="100%" stopColor={TEAM_COLOR.B} stopOpacity={0.7} />
              </linearGradient>
              <linearGradient id="atkStroke" x1="0" y1="0" x2="0" y2="1">
                <stop offset={strokeOffset} stopColor={TEAM_COLOR.A} />
                <stop offset={strokeOffset} stopColor={TEAM_COLOR.B} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 5" stroke="#2d5fb8" strokeOpacity={0.45} vertical={false} />
            <XAxis dataKey="index" hide />
            <YAxis
              domain={[-extent, extent]}
              ticks={ticks}
              tickFormatter={(v: number) => (v > 0 ? `+${v}` : `${v}`)}
              tick={{ fontSize: 11, fill: "#dbe6ff", fontWeight: 700 }}
              tickLine={false}
              axisLine={{ stroke: "#dbe6ff", strokeOpacity: 0.6 }}
              width={40}
            />
            <ReferenceLine y={0} stroke="#eef3ff" strokeDasharray="5 4" strokeOpacity={0.85} />
            <Tooltip
              content={<MomentumTooltip teamNames={teamNames} />}
              cursor={{ stroke: "#eef3ff", strokeWidth: 1.5 }}
            />
            <Area
              type="monotone"
              dataKey="diff"
              baseValue={0}
              stroke="url(#atkStroke)"
              strokeWidth={2.5}
              fill="url(#atkFill)"
              dot={(props: { cx?: number; cy?: number; payload?: ChartPoint; index?: number }) => {
                const { cx, cy, payload, index } = props
                if (cx == null || cy == null || !payload) return <g key={index} />
                return (
                  <circle
                    key={index}
                    cx={cx}
                    cy={cy}
                    r={4.5}
                    fill={TEAM_COLOR[payload.team]}
                    stroke="#fff"
                    strokeWidth={1.5}
                  />
                )
              }}
              activeDot={{ r: 7, fill: "#fff", stroke: TEAM_COLOR.B, strokeWidth: 3 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-0">
        {(["A", "B"] as Team[]).map((team) => {
          const teamPlays = lastByTeam(team)
          return (
            <div key={team} className={`min-w-0 px-3 ${team === "A" ? "border-r border-[rgba(47,123,255,0.4)]" : ""}`}>
              <div className="mb-2 flex items-center gap-2">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white"
                  style={{ backgroundColor: TEAM_COLOR[team] }}
                >
                  {team}
                </span>
                <span className="truncate text-base font-bold">{teamNames[team]}</span>
              </div>
              {teamPlays.length === 0 ? (
                <p className="py-3 text-center text-sm italic text-[var(--atk-muted)]">Sem jogadas ainda</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {teamPlays.map((play) => {
                    const style = RESULT_STYLES[resultKey(play)]
                    return (
                      <li key={play.id} className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: style.dot }} />
                          <span className="truncate text-sm">{playSummary(play)}</span>
                        </span>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${style.pill}`}>
                          {style.label}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function MomentumTooltip({
  active,
  payload,
  teamNames,
}: {
  active?: boolean
  payload?: Array<{ payload: ChartPoint }>
  teamNames: TeamNames
}) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0].payload
  const style = RESULT_STYLES[point.result]
  return (
    <div className="rounded-xl border border-[rgba(47,123,255,0.8)] bg-[#050d22]/95 p-3 shadow-[0_0_20px_rgba(47,123,255,0.45)]">
      <p className="mb-1 flex items-center gap-2 text-sm font-bold">
        <span className="size-2.5 rounded-full" style={{ backgroundColor: TEAM_COLOR[point.team] }} />
        Jogada #{point.index} – {teamNames[point.team]}
      </p>
      <p className="mb-2 text-xs text-[var(--atk-text)]">
        {point.summary} ({style.label})
      </p>
      <p className="flex gap-3 text-xs font-bold">
        <span style={{ color: "#4ee0ff" }}>
          {teamNames.A}: {point.A}
        </span>
        <span style={{ color: TEAM_COLOR.B }}>
          {teamNames.B}: {point.B}
        </span>
      </p>
    </div>
  )
}
