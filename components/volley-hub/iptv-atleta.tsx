"use client"

import { useState } from "react"
import useSWR, { useSWRConfig } from "swr"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts"
import { AthleteGrid } from "./athlete-grid"
import { GestaoLinkCard } from "./gestao-link-card"
import {
  BackButton,
  EmptyState,
  EvolutionRow,
  FUND_COLORS,
  HubCard,
  IptvBadge,
  PageHeader,
  ProfileHero,
  ScoreRing,
  chartAxisTick,
  chartTooltipStyle,
} from "./ui"
import { getAthlete, listEntriesForAthlete, deleteAthlete } from "@/lib/hub/data"
import { listAssessments } from "@/lib/hub/physical"
import { getGestaoAthlete } from "@/app/volley-hub/actions/gestao-link"
import { buildChapters, evolutionSeries, overallTrend } from "@/lib/hub/aggregate"
import { aggregateFundamentals, FUNDAMENTALS, FUNDAMENTAL_LABELS, successRate, trendFrom } from "@/lib/hub/stats"
import { computeIPTV, generateEvaluation } from "@/lib/hub/intelligence"
import { exportAthletePdf } from "@/lib/hub/export-pdf"
import { Button } from "@/components/ui/button"
import { FileDown, Sparkles, Trash2, Radar as RadarIcon, LineChart as LineChartIcon, Gauge, ListChecks } from "lucide-react"

export function IptvAtleta({ initialAthleteId }: { initialAthleteId?: string }) {
  const [athleteId, setAthleteId] = useState<string | undefined>(initialAthleteId)
  const [exporting, setExporting] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState("")
  const { mutate } = useSWRConfig()

  const { data, isLoading } = useSWR(athleteId ? ["iptv-atleta", athleteId] : null, async () => {
    const [athlete, entries] = await Promise.all([getAthlete(athleteId!), listEntriesForAthlete(athleteId!)])
    return { athlete, entries }
  })

  async function handleDelete() {
    if (!athleteId) return
    setDeleting(true)
    setDeleteError("")
    try {
      await deleteAthlete(athleteId)
      await mutate("hub-athletes-picker")
      await mutate("hub-athletes-showcase")
      setConfirmingDelete(false)
      setAthleteId(undefined)
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Não foi possível excluir a atleta.")
    } finally {
      setDeleting(false)
    }
  }

  const chapters = data ? buildChapters(data.entries) : []
  const overall = data ? aggregateFundamentals(data.entries.map((e) => e.stats)) : null
  const series = evolutionSeries(chapters)
  const { trend } = overallTrend(chapters)

  const last = chapters[chapters.length - 1]
  const prev = chapters[chapters.length - 2]

  const lastTgpEntry = data ? [...data.entries].reverse().find((e) => e.tgp != null) : undefined
  const lastTgp = lastTgpEntry?.tgp ?? null

  const evaluation =
    data?.athlete && last
      ? generateEvaluation({
          athleteName: data.athlete.full_name,
          position: data.athlete.position || last.entries[0]?.position || "",
          current: last.fundamentals,
          previous: prev?.fundamentals,
        })
      : ""

  const radarData = FUNDAMENTALS.map((key) => ({
    fundamento: FUNDAMENTAL_LABELS[key],
    atual: last ? successRate(last.fundamentals[key]) : 0,
    anterior: prev ? successRate(prev.fundamentals[key]) : null,
  }))

  async function handlePDF() {
    if (!data?.athlete) return
    setExporting(true)
    try {
      const assessments = await listAssessments(data.athlete.id)
      const gestao =
        data.athlete.gestao_atleta_id != null ? await getGestaoAthlete(data.athlete.gestao_atleta_id) : null
      await exportAthletePdf(data.athlete, data.entries, { assessments, gestao })
    } finally {
      setExporting(false)
    }
  }

  if (!athleteId) {
    return (
      <div>
        <PageHeader
          eyebrow="Índice técnico"
          title="IPTV Atleta"
          description="Escolha uma atleta para ver o perfil técnico, a evolução dos fundamentos e a avaliação inteligente."
        />
        <AthleteGrid onSelect={setAthleteId} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton onClick={() => setAthleteId(undefined)} />
        {data?.athlete && chapters.length > 0 && (
          <Button onClick={handlePDF} disabled={exporting} className="gap-2">
            <FileDown className="size-4" />
            {exporting ? "Gerando..." : "Gerar PDF"}
          </Button>
        )}
      </div>

      {isLoading && <div className="h-36 animate-pulse rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]" />}

      {!isLoading && data?.athlete && chapters.length === 0 && (
        <EmptyState title="Sem histórico" description="Esta atleta ainda não possui capítulos de histórico importados." />
      )}

      {!isLoading && data?.athlete && overall && chapters.length > 0 && (
        <>
          <ProfileHero
            eyebrow="Perfil técnico"
            name={data.athlete.full_name}
            meta={[data.athlete.position, data.athlete.category, data.athlete.team].filter((v): v is string => Boolean(v))}
          >
            <IptvBadge value={computeIPTV(overall, data.athlete.position)} trend={trend} label="IPTV geral" />
            {confirmingDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--hub-muted)]">Excluir?</span>
                <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting}>
                  {deleting ? "Excluindo..." : "Sim, excluir"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setConfirmingDelete(false)} disabled={deleting}>
                  Cancelar
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setConfirmingDelete(true)}
                aria-label="Excluir atleta"
                title="Excluir atleta do histórico"
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            )}
          </ProfileHero>
          {deleteError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {deleteError}
            </p>
          )}

          <GestaoLinkCard athlete={data.athlete} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <HubCard
              className="lg:col-span-3"
              title="Perfil de fundamentos"
              description={prev ? "Competição atual sobre a anterior." : "Aproveitamento por fundamento."}
              icon={RadarIcon}
            >
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="75%">
                    <PolarGrid stroke="var(--hub-border-strong)" />
                    <PolarAngleAxis dataKey="fundamento" tick={{ fontSize: 12, fill: "var(--hub-text)", fontWeight: 600 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    {prev && (
                      <Radar
                        name="Anterior"
                        dataKey="anterior"
                        stroke="#2494e8"
                        fill="#2494e8"
                        fillOpacity={0.12}
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                    )}
                    <Radar name="Atual" dataKey="atual" stroke="#ff8a00" fill="#ff8a00" fillOpacity={0.3} strokeWidth={2.5} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </HubCard>

            <HubCard
              className="lg:col-span-2"
              title="Último TGP"
              description="Pontos da atleta ÷ pontos da equipe no scout mais recente. Não entra no IPTV."
              icon={Gauge}
            >
              {lastTgp != null ? (
                <div className="flex flex-col items-center gap-3 py-2">
                  <ScoreRing value={lastTgp} size={140} stroke={14} color="#ff8a00" label="TGP" />
                  {lastTgpEntry?.competition && (
                    <p className="text-center text-xs text-[var(--hub-muted)]">
                      {lastTgpEntry.competition}
                      {lastTgpEntry.season ? ` • ${lastTgpEntry.season}` : ""}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[var(--hub-muted)]">
                  Ainda não há TGP registrado. Ele será preenchido no próximo scout importado.
                </p>
              )}
            </HubCard>
          </div>

          <HubCard title="Evolução dos fundamentos" description="Percentual de aproveitamento por competição." icon={LineChartIcon}>
            {series.length > 1 ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--hub-border)" vertical={false} />
                    <XAxis dataKey="label" tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {FUNDAMENTALS.map((key) => (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        name={FUNDAMENTAL_LABELS[key]}
                        stroke={FUND_COLORS[key]}
                        strokeWidth={2.5}
                        dot={{ r: 3.5, strokeWidth: 0, fill: FUND_COLORS[key] }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-[var(--hub-muted)]">
                É necessário mais de uma competição para traçar a evolução ao longo do tempo.
              </p>
            )}
          </HubCard>

          <HubCard
            title="Indicadores"
            description="Percentual atual e tendência entre a última e a penúltima competição."
            icon={ListChecks}
          >
            <div className="divide-y divide-[var(--hub-border)]">
              {FUNDAMENTALS.map((key) => {
                if (overall[key].total === 0) return null
                const curPct = last ? successRate(last.fundamentals[key]) : successRate(overall[key])
                const prevPct = prev && prev.fundamentals[key].total > 0 ? successRate(prev.fundamentals[key]) : null
                const t = prevPct !== null ? trendFrom(prevPct, curPct) : "stable"
                return (
                  <EvolutionRow
                    key={key}
                    label={FUNDAMENTAL_LABELS[key]}
                    percent={curPct}
                    trend={t}
                    color={FUND_COLORS[key]}
                    hint={prevPct !== null ? `anterior ${prevPct}%` : "sem histórico anterior"}
                  />
                )
              })}
            </div>
          </HubCard>

          <HubCard
            title="Avaliação Inteligente"
            description="Texto gerado automaticamente a partir dos dados do scout e da posição."
            icon={Sparkles}
          >
            <p className="text-pretty leading-relaxed text-[var(--hub-text)]">{evaluation}</p>
          </HubCard>
        </>
      )}
    </div>
  )
}
