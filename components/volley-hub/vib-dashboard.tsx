"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Crown,
  Hand,
  Layers,
  Medal,
  Send,
  ShieldCheck,
  Swords,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react"
import { Avatar, EmptyState, HubCard, chartAxisTick, chartTooltipStyle } from "./ui"
import { listAthletes, listEntriesForAthlete } from "@/lib/hub/data"
import { listAssessments } from "@/lib/hub/physical"
import { computeIGD } from "@/lib/hub/igd"
import { percentuais } from "@/lib/hub/intelligence"
import { aggregateFundamentals, FUNDAMENTALS, FUNDAMENTAL_LABELS, type Fundamental } from "@/lib/hub/stats"
import { VIB_CLASSIFICATION_LABEL, type VibClassification, type VibCompareResult } from "@/lib/hub/vib"

const ORANGE = "#ff8a00"
const AMBER = "#ffb347"
const BLUE = "#2494e8"
const SKY = "#7cc4ff"

const FUND_ICONS: Record<Fundamental, typeof Zap> = {
  ataque: Zap,
  recepcao: ShieldCheck,
  defesa: Activity,
  bloqueio: Hand,
  saque: Send,
}

export interface VibDashboardProps {
  name: string
  team: string | null
  identity: { position: string | null; category: string | null; birthDate: string | null; club: string | null }
  athleteId: string
  igd: number
  classification: VibClassification
  compare: VibCompareResult
  history: { season: string; classification: VibClassification; athleteIgd: number }[]
  fundamentals: Record<Fundamental, number>
}

export function VibDashboard(props: VibDashboardProps) {
  const { name, team, identity, athleteId, igd, classification, compare, history, fundamentals } = props
  const [rivalId, setRivalId] = useState<string>("")

  const sortedHistory = useMemo(() => [...history].sort((a, b) => a.season.localeCompare(b.season)), [history])
  const previous = sortedHistory.length > 0 ? sortedHistory[sortedHistory.length - 1] : null
  const delta = previous ? igd - previous.athleteIgd : null

  const { data: athletes } = useSWR("hub-athletes", listAthletes)
  const rivals = (athletes ?? []).filter((a) => a.id !== athleteId)
  const rivalMeta = rivals.find((a) => a.id === rivalId)

  const { data: rival, isLoading: rivalLoading } = useSWR(rivalId ? ["vib-rival", rivalId] : null, async () => {
    const [entries, assessments] = await Promise.all([listEntriesForAthlete(rivalId), listAssessments(rivalId)])
    return {
      fundamentals: percentuais(aggregateFundamentals(entries.map((e) => e.stats))),
      igd: computeIGD(entries, assessments).igd,
    }
  })

  return (
    <div className="space-y-4">
      <FilterPills team={team ?? identity.club} position={identity.position} sample={compare.sampleSize} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
        <div className="xl:col-span-3">
          <AthleteCard name={name} identity={identity} classification={classification} />
        </div>
        <div className="xl:col-span-3">
          <IndexGauge igd={igd} delta={delta} classification={classification} />
        </div>
        <div className="xl:col-span-3">
          <IndexComparison igd={igd} compare={compare} />
        </div>
        <div className="xl:col-span-3">
          <BandRanking compare={compare} igd={igd} position={identity.position} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <FundamentalIndex fundamentals={fundamentals} rival={rival?.fundamentals} />
        <PerformanceRadar
          fundamentals={fundamentals}
          rival={rival?.fundamentals}
          name={name}
          rivalName={rivalMeta?.full_name}
        />
        <VibEvolution history={sortedHistory} currentIgd={igd} />
      </div>

      <RivalBar
        athletes={rivals.map((a) => ({ id: a.id, name: a.full_name }))}
        value={rivalId}
        onChange={setRivalId}
      />

      {rivalId && (
        <RivalResult
          loading={rivalLoading}
          name={name}
          igd={igd}
          fundamentals={fundamentals}
          rivalName={rivalMeta?.full_name ?? "Atleta"}
          rivalIgd={rival?.igd ?? null}
          rivalFundamentals={rival?.fundamentals}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Filtros de contexto                                                 */
/* ------------------------------------------------------------------ */

function FilterPills({ team, position, sample }: { team: string | null; position: string | null; sample: number }) {
  const items = [
    { label: "Equipe", value: team || "—" },
    { label: "Posição", value: position || "—" },
    { label: "Base de comparação", value: "Plataforma" },
  ]
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {items.map((i) => (
        <div
          key={i.label}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] px-4 py-2 text-sm"
        >
          <span className="text-[var(--hub-muted)]">{i.label}:</span>
          <span className="font-extrabold text-[var(--hub-text)]">{i.value}</span>
        </div>
      ))}
      <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[var(--hub-accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--hub-accent)]">
        <Users className="size-3.5" />
        Amostra anônima: {sample}
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Cartão da atleta                                                    */
/* ------------------------------------------------------------------ */

function AthleteCard({
  name,
  identity,
  classification,
}: {
  name: string
  identity: VibDashboardProps["identity"]
  classification: VibClassification
}) {
  const year = identity.birthDate ? new Date(identity.birthDate).getFullYear() : null
  const meta = [identity.position, identity.category, year].filter(Boolean).join("  |  ")
  return (
    <div
      className="relative flex h-full min-h-72 flex-col justify-end overflow-hidden rounded-2xl border-2 p-5"
      style={{
        borderColor: ORANGE,
        background: `radial-gradient(120% 90% at 50% 0%, ${ORANGE}33, transparent 60%), linear-gradient(180deg, var(--hub-surface), var(--hub-bg-deep))`,
        boxShadow: `0 0 28px ${ORANGE}33`,
      }}
    >
      <div className="absolute inset-x-0 top-6 flex justify-center">
        <Avatar name={name} size="lg" />
      </div>
      <div className="mt-24">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[var(--hub-bg)]"
          style={{ background: ORANGE }}
        >
          {classification === "excelente" && <Crown className="size-3.5" />}
          {VIB_CLASSIFICATION_LABEL[classification]}
        </span>
        <h3 className="mt-3 text-balance text-2xl font-black uppercase italic leading-tight tracking-tight text-[var(--hub-text)]">
          {name}
        </h3>
        <p className="mt-1 text-sm text-[var(--hub-muted)]">{meta || "Sem dados cadastrais"}</p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Medidor circular do índice                                          */
/* ------------------------------------------------------------------ */

function IndexGauge({
  igd,
  delta,
  classification,
}: {
  igd: number
  delta: number | null
  classification: VibClassification
}) {
  const size = 230
  const stroke = 18
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const sweep = 0.75
  const pct = Math.max(0, Math.min(1, igd / 100))
  const up = delta != null && delta >= 0

  return (
    <HubCard className="h-full" title="Índice" icon={BarChart3}>
      <div className="flex flex-col items-center">
        <div className="relative" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Índice VIB ${igd}`}>
            <defs>
              <linearGradient id="vibGaugeFill" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor={ORANGE} />
                <stop offset="100%" stopColor={AMBER} />
              </linearGradient>
              <filter id="vibGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <g transform={`rotate(135 ${size / 2} ${size / 2})`}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="var(--hub-bg-deep)"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${c * sweep} ${c}`}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={BLUE}
                strokeOpacity={0.55}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${c * sweep * 0.12} ${c}`}
                strokeDashoffset={-c * sweep * 0.88}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="url(#vibGaugeFill)"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${c * sweep * pct} ${c}`}
                filter="url(#vibGlow)"
                className="transition-[stroke-dasharray] duration-700 ease-out"
              />
            </g>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--hub-muted)]">Índice</span>
            <span className="-mt-0.5 text-lg font-black italic" style={{ color: ORANGE }}>
              VIB
            </span>
            <span className="text-6xl font-black tabular-nums leading-none text-[var(--hub-text)]">{igd}</span>
          </div>
        </div>

        {delta != null ? (
          <div className="mt-1 flex flex-col items-center">
            <span
              className={`inline-flex items-center gap-1 text-lg font-black tabular-nums ${
                up ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {up ? <ArrowUpRight className="size-5" /> : <ArrowDownRight className="size-5" />}
              {up ? "+" : ""}
              {delta}
            </span>
            <span className="text-xs text-[var(--hub-muted)]">vs. último registro</span>
          </div>
        ) : (
          <div className="mt-1 flex flex-col items-center">
            <span className="text-sm font-extrabold uppercase italic" style={{ color: ORANGE }}>
              {VIB_CLASSIFICATION_LABEL[classification]}
            </span>
            <span className="text-xs text-[var(--hub-muted)]">Registre o VIB para acompanhar a variação</span>
          </div>
        )}
      </div>
    </HubCard>
  )
}

/* ------------------------------------------------------------------ */
/* Comparativo de índice                                               */
/* ------------------------------------------------------------------ */

function IndexComparison({ igd, compare }: { igd: number; compare: VibCompareResult }) {
  const bandAvgs = compare.bandAverages.filter((v): v is number => v != null)
  const platformAvg = bandAvgs.length > 0 ? Math.round(bandAvgs.reduce((a, b) => a + b, 0) / bandAvgs.length) : null
  const top = compare.bandAverages[0]

  const rows = [
    { label: "Sua atleta", value: igd, from: ORANGE, to: AMBER, strong: true },
    { label: "Média da Faixa 1 (topo)", value: top, from: BLUE, to: SKY, strong: false },
    { label: "Média da Plataforma", value: platformAvg, from: "#1b6fb8", to: BLUE, strong: false },
  ]

  return (
    <HubCard className="h-full" title="Comparativo de Índice" icon={Layers}>
      <div className="space-y-5">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className={`text-sm ${row.strong ? "font-extrabold text-[var(--hub-text)]" : "text-[var(--hub-muted)]"}`}>
                {row.label}
              </span>
              <span className="text-xl font-black tabular-nums text-[var(--hub-text)]">{row.value ?? "—"}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-[var(--hub-bg-deep)]">
              <div
                className="h-full rounded-full transition-[width] duration-700 ease-out"
                style={{
                  width: `${row.value != null ? Math.max(3, Math.min(100, row.value)) : 0}%`,
                  background: `linear-gradient(90deg, ${row.from}, ${row.to})`,
                  boxShadow: row.strong ? `0 0 12px ${ORANGE}66` : undefined,
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-5 text-pretty text-xs leading-relaxed text-[var(--hub-muted)]">
        Comparação com atletas da mesma posição e idade (±1 ano) na plataforma.
      </p>
    </HubCard>
  )
}

/* ------------------------------------------------------------------ */
/* Posição estatística (faixas anônimas)                               */
/* ------------------------------------------------------------------ */

const BAND_TIER: Record<number, string> = { 1: "Muito Bom", 2: "Bom", 3: "Neutro", 4: "Abaixo do esperado" }

function BandRanking({
  compare,
  igd,
  position,
}: {
  compare: VibCompareResult
  igd: number
  position: string | null
}) {
  const athleteBand = compare.isExcellent ? 1 : compare.band
  return (
    <HubCard className="h-full" title={`Ranking${position ? ` · ${position}` : ""}`} icon={Medal}>
      <ol className="space-y-2">
        {compare.isExcellent && (
          <li
            className="flex items-center gap-3 rounded-xl border px-3 py-2.5"
            style={{ borderColor: "#34d39966", background: "#34d3991a" }}
          >
            <Crown className="size-5 shrink-0 text-emerald-400" />
            <span className="flex-1 text-sm font-black uppercase italic text-emerald-300">Excelente</span>
            <span className="text-sm font-black tabular-nums text-emerald-300">{igd}</span>
          </li>
        )}
        {[1, 2, 3, 4].map((b) => {
          const avg = compare.bandAverages[b - 1]
          const mine = athleteBand === b && !compare.isExcellent
          return (
            <li
              key={b}
              className="flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors"
              style={
                mine
                  ? { borderColor: ORANGE, background: `${ORANGE}1f`, boxShadow: `0 0 14px ${ORANGE}33` }
                  : { borderColor: "var(--hub-border)", background: "var(--hub-bg-deep)" }
              }
            >
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-black"
                style={mine ? { background: ORANGE, color: "#000" } : { background: "var(--hub-surface)", color: "var(--hub-text)" }}
              >
                {b}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm font-extrabold ${mine ? "" : "text-[var(--hub-text)]"}`} style={mine ? { color: ORANGE } : undefined}>
                  {mine ? "Sua atleta" : `Faixa ${b}`}
                </span>
                <span className="block truncate text-[11px] text-[var(--hub-muted)]">{BAND_TIER[b]}</span>
              </span>
              <span className="text-base font-black tabular-nums" style={mine ? { color: ORANGE } : { color: "var(--hub-text)" }}>
                {avg ?? "—"}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-pretty text-[11px] leading-relaxed text-[var(--hub-muted)]">
        Médias de cada faixa (quartis do IGD). A identidade de outras atletas nunca é exibida.
      </p>
    </HubCard>
  )
}

/* ------------------------------------------------------------------ */
/* Índice por fundamento                                               */
/* ------------------------------------------------------------------ */

function FundamentalIndex({
  fundamentals,
  rival,
}: {
  fundamentals: Record<Fundamental, number>
  rival?: Record<Fundamental, number>
}) {
  return (
    <HubCard title="Índice por Fundamento" icon={BarChart3}>
      <ul className="space-y-4">
        {FUNDAMENTALS.map((f) => {
          const Icon = FUND_ICONS[f]
          const value = fundamentals[f]
          return (
            <li key={f}>
              <div className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--hub-bg-deep)]">
                  <Icon className="size-4" style={{ color: ORANGE }} />
                </span>
                <span className="w-20 shrink-0 text-sm font-semibold text-[var(--hub-text)]">{FUNDAMENTAL_LABELS[f]}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--hub-bg-deep)]">
                  <div
                    className="h-full rounded-full transition-[width] duration-700 ease-out"
                    style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: `linear-gradient(90deg, ${ORANGE}, ${AMBER})` }}
                  />
                </div>
                <span className="w-10 shrink-0 text-right text-base font-black tabular-nums text-[var(--hub-text)]">{value}</span>
              </div>
              {rival && (
                <div className="ml-11 mt-1.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--hub-bg-deep)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(0, Math.min(100, rival[f]))}%`, background: `linear-gradient(90deg, ${BLUE}, ${SKY})` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right text-xs font-bold tabular-nums" style={{ color: SKY }}>
                    {rival[f]}
                  </span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </HubCard>
  )
}

/* ------------------------------------------------------------------ */
/* Perfil de desempenho (radar)                                        */
/* ------------------------------------------------------------------ */

function PerformanceRadar({
  fundamentals,
  rival,
  name,
  rivalName,
}: {
  fundamentals: Record<Fundamental, number>
  rival?: Record<Fundamental, number>
  name: string
  rivalName?: string
}) {
  const data = FUNDAMENTALS.map((f) => ({
    label: FUNDAMENTAL_LABELS[f],
    atleta: fundamentals[f],
    rival: rival ? rival[f] : undefined,
  }))

  return (
    <HubCard title="Perfil de Desempenho" icon={Swords}>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="68%">
            <defs>
              <radialGradient id="vibRadarFill">
                <stop offset="0%" stopColor={ORANGE} stopOpacity={0.15} />
                <stop offset="100%" stopColor={ORANGE} stopOpacity={0.6} />
              </radialGradient>
            </defs>
            <PolarGrid stroke="var(--hub-border-strong)" />
            <PolarAngleAxis
              dataKey="label"
              tick={({ x, y, payload, textAnchor, index }: any) => (
                <g>
                  <text x={x} y={y - 4} textAnchor={textAnchor} fontSize={11} fill="var(--hub-muted)">
                    {payload.value}
                  </text>
                  <text x={x} y={y + 11} textAnchor={textAnchor} fontSize={13} fontWeight={800} fill={ORANGE}>
                    {data[index]?.atleta}
                  </text>
                </g>
              )}
            />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            {rival && (
              <Radar
                name={rivalName ?? "Comparada"}
                dataKey="rival"
                stroke={BLUE}
                strokeWidth={2}
                fill={BLUE}
                fillOpacity={0.2}
              />
            )}
            <Radar
              name={name}
              dataKey="atleta"
              stroke={ORANGE}
              strokeWidth={2.5}
              fill="url(#vibRadarFill)"
              dot={{ r: 3.5, fill: "#fff", stroke: ORANGE, strokeWidth: 2 }}
            />
            <Tooltip contentStyle={chartTooltipStyle} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      {rival && (
        <div className="mt-1 flex flex-wrap justify-center gap-4 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-[var(--hub-text)]">
            <span className="size-2.5 rounded-full" style={{ background: ORANGE }} />
            {name}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--hub-text)]">
            <span className="size-2.5 rounded-full" style={{ background: BLUE }} />
            {rivalName}
          </span>
        </div>
      )}
    </HubCard>
  )
}

/* ------------------------------------------------------------------ */
/* Evolução do VIB                                                     */
/* ------------------------------------------------------------------ */

function VibEvolution({
  history,
  currentIgd,
}: {
  history: { season: string; athleteIgd: number }[]
  currentIgd: number
}) {
  const data = [
    ...history.map((h) => ({ label: h.season, igd: h.athleteIgd })),
    { label: "Atual", igd: currentIgd },
  ]

  return (
    <HubCard title="Evolução do VIB" icon={TrendingUp}>
      {data.length < 2 ? (
        <EmptyState
          title="Sem histórico ainda"
          description="Use “Registrar VIB” abaixo para guardar a temporada e acompanhar a evolução."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 24, right: 20, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="vibEvoGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={ORANGE} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={ORANGE} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--hub-border)" vertical={false} />
              <XAxis dataKey="label" tick={chartAxisTick} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={chartAxisTick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={chartTooltipStyle} />
              <Area
                type="monotone"
                dataKey="igd"
                name="VIB"
                stroke={ORANGE}
                strokeWidth={3}
                fill="url(#vibEvoGrad)"
                dot={{ r: 5, fill: "#fff", stroke: ORANGE, strokeWidth: 2 }}
                activeDot={{ r: 7 }}
              >
                <LabelList dataKey="igd" position="top" fill="var(--hub-text)" fontSize={12} fontWeight={800} />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </HubCard>
  )
}

/* ------------------------------------------------------------------ */
/* Barra de comparação com outra atleta                                */
/* ------------------------------------------------------------------ */

function RivalBar({
  athletes,
  value,
  onChange,
}: {
  athletes: { id: string; name: string }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-3 rounded-full border bg-[var(--hub-surface)] p-2"
      style={{ borderColor: `${ORANGE}66`, boxShadow: `0 0 24px ${ORANGE}1f` }}
    >
      <span
        className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-black text-[var(--hub-bg)]"
        style={{ background: `linear-gradient(90deg, ${ORANGE}, ${AMBER})` }}
      >
        <Users className="size-4" />
        Comparar atleta
      </span>
      <span className="flex size-9 items-center justify-center rounded-full bg-[var(--hub-bg-deep)] text-xs font-black text-[var(--hub-text)]">
        VS
      </span>
      <label className="min-w-56 flex-1">
        <span className="sr-only">Selecionar atleta para comparar</span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-full border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] px-5 py-3 text-sm font-semibold text-[var(--hub-text)] focus:border-[var(--hub-accent)] focus:outline-none"
        >
          <option value="">Selecionar atleta da plataforma</option>
          {athletes.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function RivalResult({
  loading,
  name,
  igd,
  fundamentals,
  rivalName,
  rivalIgd,
  rivalFundamentals,
}: {
  loading: boolean
  name: string
  igd: number
  fundamentals: Record<Fundamental, number>
  rivalName: string
  rivalIgd: number | null
  rivalFundamentals?: Record<Fundamental, number>
}) {
  if (loading || !rivalFundamentals) {
    return <div className="h-40 animate-pulse rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]" />
  }
  const igdDiff = rivalIgd != null ? igd - rivalIgd : null

  return (
    <HubCard title="Confronto direto" icon={Swords} description={`${name} contra ${rivalName}`}>
      <div className="mb-5 grid grid-cols-3 items-center gap-3 text-center">
        <div>
          <p className="truncate text-xs font-bold uppercase text-[var(--hub-muted)]">{name}</p>
          <p className="text-4xl font-black tabular-nums" style={{ color: ORANGE }}>
            {igd}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">Diferença IGD</p>
          <p
            className={`text-2xl font-black tabular-nums ${
              igdDiff == null ? "text-[var(--hub-muted)]" : igdDiff >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {igdDiff == null ? "—" : `${igdDiff >= 0 ? "+" : ""}${igdDiff}`}
          </p>
        </div>
        <div>
          <p className="truncate text-xs font-bold uppercase text-[var(--hub-muted)]">{rivalName}</p>
          <p className="text-4xl font-black tabular-nums" style={{ color: SKY }}>
            {rivalIgd ?? "—"}
          </p>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {FUNDAMENTALS.map((f) => {
          const diff = fundamentals[f] - rivalFundamentals[f]
          return (
            <li key={f} className="rounded-xl border border-[var(--hub-border)] bg-[var(--hub-bg-deep)] px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">{FUNDAMENTAL_LABELS[f]}</p>
              <p className="mt-1 flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-lg font-black" style={{ color: ORANGE }}>
                  {fundamentals[f]}
                </span>
                <span className={`text-xs font-bold ${diff >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                  {diff >= 0 ? "+" : ""}
                  {diff}
                </span>
                <span className="text-lg font-black" style={{ color: SKY }}>
                  {rivalFundamentals[f]}
                </span>
              </p>
            </li>
          )
        })}
      </ul>
    </HubCard>
  )
}
