"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { useSearchParams } from "next/navigation"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { CalendarClock, Layers, LineChart as LineChartIcon, Trophy, TrendingUp } from "lucide-react"
import { listAthletes, listEntriesForAthlete } from "@/lib/hub/data"
import { buildChapters, overallTrend } from "@/lib/hub/aggregate"
import { FUNDAMENTALS, FUNDAMENTAL_LABELS, successRate } from "@/lib/hub/stats"
import { AthleteGrid } from "./athlete-grid"
import {
  BackButton,
  EmptyState,
  FUND_COLORS,
  HubCard,
  KpiTile,
  PageHeader,
  ProfileHero,
  ScoreRing,
  TrendBadge,
  chartAxisTick,
  chartTooltipStyle,
} from "./ui"
import type { HubAthlete } from "@/lib/hub/types"

export function HubTimeline() {
  const searchParams = useSearchParams()
  const { data: athletes } = useSWR("hub-athletes", listAthletes)
  const [athleteId, setAthleteId] = useState("")

  useEffect(() => {
    const fromUrl = searchParams.get("athlete")
    if (fromUrl) setAthleteId(fromUrl)
  }, [searchParams])

  const list: HubAthlete[] = athletes ?? []
  const { data: entries } = useSWR(athleteId ? ["timeline", athleteId] : null, () =>
    listEntriesForAthlete(athleteId),
  )
  const chapters = buildChapters(entries ?? [])
  const athlete = list.find((a) => a.id === athleteId)
  const { trend, deltaIPTV } = overallTrend(chapters)
  const seasons = new Set(chapters.map((c) => c.season).filter(Boolean)).size
  const series = chapters.map((c, i) => ({
    label: c.competition || c.season || `Capítulo ${i + 1}`,
    iptv: c.iptv,
  }))
  const latest = chapters[chapters.length - 1]

  if (!athleteId) {
    return (
      <div>
        <PageHeader
          eyebrow="Carreira"
          title="Linha do Tempo"
          description="Escolha uma atleta para ver a trajetória completa, competição a competição."
        />
        <AthleteGrid onSelect={setAthleteId} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <BackButton onClick={() => setAthleteId("")} />

      {chapters.length === 0 ? (
        <EmptyState
          title="Sem capítulos"
          description="Esta atleta ainda não tem histórico importado no Volley Tech."
        />
      ) : (
        <>
          {athlete && (
            <ProfileHero
              eyebrow="Trajetória da atleta"
              name={athlete.full_name}
              meta={[athlete.position, athlete.category, athlete.team].filter((v): v is string => Boolean(v))}
            >
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-col items-center">
                  <ScoreRing value={latest.iptv} size={84} stroke={9} />
                  <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">
                    IPTV atual
                  </span>
                </div>
              </div>
            </ProfileHero>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiTile icon={Layers} label="Capítulos" value={chapters.length} hint="Competições registradas" />
            <KpiTile icon={CalendarClock} label="Temporadas" value={seasons || 1} hint="Anos de histórico" />
            <KpiTile
              icon={TrendingUp}
              label="Variação IPTV"
              value={`${deltaIPTV > 0 ? "+" : ""}${deltaIPTV}`}
              hint="Último vs. anterior"
              accent={deltaIPTV > 0 ? "#34d399" : deltaIPTV < 0 ? "#f87171" : undefined}
            />
            <div className="flex flex-col justify-between rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">Tendência</span>
              <div>
                <TrendBadge trend={trend} />
              </div>
            </div>
          </div>

          {series.length > 1 && (
            <HubCard title="Evolução do IPTV" description="Índice técnico a cada capítulo da carreira." icon={LineChartIcon}>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="tl-iptv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ff8a00" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#ff8a00" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--hub-border)" vertical={false} />
                    <XAxis dataKey="label" tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} cursor={{ stroke: "var(--hub-border-strong)" }} />
                    <Area
                      type="monotone"
                      dataKey="iptv"
                      name="IPTV"
                      stroke="#ff8a00"
                      strokeWidth={3}
                      fill="url(#tl-iptv)"
                      dot={{ r: 4, fill: "#ff8a00", strokeWidth: 0 }}
                      activeDot={{ r: 6 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </HubCard>
          )}

          <ol className="relative ml-3 border-l-2 border-[var(--hub-border-strong)] pl-6">
            {[...chapters].reverse().map((c, i) => (
              <li key={c.key} className="relative mb-6 last:mb-0">
                <span
                  className={`absolute -left-[35px] top-5 flex size-5 items-center justify-center rounded-full ring-4 ring-[var(--hub-bg)] ${
                    i === 0 ? "bg-[var(--hub-accent)]" : "bg-[var(--hub-border-strong)]"
                  }`}
                  aria-hidden="true"
                />
                <HubCard>
                  <div className="flex flex-wrap items-center gap-4">
                    <ScoreRing value={c.iptv} size={76} stroke={8} />
                    <div className="min-w-0 flex-1 basis-48">
                      <div className="flex flex-wrap items-center gap-2">
                        <Trophy className="size-4 shrink-0 text-[var(--hub-accent)]" />
                        <h3 className="text-base font-extrabold uppercase italic tracking-tight text-[var(--hub-text)]">
                          {c.competition || "Competição"}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--hub-muted)]">
                        {[c.team, c.category].filter(Boolean).join(" • ") || "—"}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hub-accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--hub-accent)]">
                      <CalendarClock className="size-3.5" />
                      {c.season || "—"}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-5 gap-2">
                    {FUNDAMENTALS.map((f) => {
                      const pct = successRate(c.fundamentals[f])
                      return (
                        <div
                          key={f}
                          className="rounded-lg border border-[var(--hub-border)] bg-[var(--hub-bg-deep)] px-2 py-2.5 text-center"
                        >
                          <p className="text-lg font-black tabular-nums text-[var(--hub-text)]">{pct}%</p>
                          <div className="mx-auto my-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--hub-border)]">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, background: FUND_COLORS[f] }} />
                          </div>
                          <p className="truncate text-[9px] font-bold uppercase tracking-wide text-[var(--hub-muted)] sm:text-[10px]">
                            {FUNDAMENTAL_LABELS[f]}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </HubCard>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
