"use client"

import { useState } from "react"
import useSWR from "swr"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts"
import { AthleteGrid } from "./athlete-grid"
import {
  BackButton,
  EmptyState,
  HubCard,
  IptvBadge,
  PageHeader,
  ProfileHero,
  ScoreRing,
  chartAxisTick,
  chartTooltipStyle,
} from "./ui"
import { getAthlete } from "@/lib/hub/data"
import {
  listAssessments,
  createAssessment,
  deleteAssessment,
  computeIPF,
  averageIPF,
  ipfSeries,
  pillarScores,
  metricsForPillar,
  PHYSICAL_METRICS,
  PILLARS,
  type NewAssessment,
} from "@/lib/hub/physical"
import { Button } from "@/components/ui/button"
import { Trash2, Plus, Dumbbell, Radar as RadarIcon, LineChart as LineChartIcon, ClipboardList } from "lucide-react"

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function IpfAtleta({ initialAthleteId }: { initialAthleteId?: string }) {
  const [athleteId, setAthleteId] = useState<string | undefined>(initialAthleteId)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const { data, isLoading, mutate } = useSWR(
    athleteId ? ["ipf-atleta", athleteId] : null,
    async () => {
      const [athlete, assessments] = await Promise.all([
        getAthlete(athleteId!),
        listAssessments(athleteId!),
      ])
      return { athlete, assessments }
    },
  )

  const assessments = data?.assessments ?? []
  const avg = averageIPF(assessments)
  const series = ipfSeries(assessments)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!athleteId) return
    setSaving(true)
    setError("")
    try {
      const form = new FormData(e.currentTarget)
      const input: NewAssessment = {
        athlete_id: athleteId,
        assessment_date: (form.get("assessment_date") as string) || todayISO(),
        notes: (form.get("notes") as string) || null,
      }
      for (const def of PHYSICAL_METRICS) {
        const raw = form.get(def.key) as string
        input[def.key] = raw?.trim() ? Number(raw) : null
      }
      await createAssessment(input)
      await mutate()
      setShowForm(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar a avaliação.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    await deleteAssessment(id)
    await mutate()
  }

  // Sem atleta selecionada: grade de todas as atletas registradas.
  if (!athleteId) {
    return (
      <div>
        <PageHeader
          eyebrow="Índice físico"
          title="IPF Físico"
          description="Escolha uma atleta para ver o histórico físico (IPF) e cadastrar avaliações."
        />
        <AthleteGrid onSelect={setAthleteId} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <BackButton onClick={() => setAthleteId(undefined)} />
        {data?.athlete && (
          <Button onClick={() => setShowForm((v) => !v)} className="gap-2">
            <Plus className="size-4" />
            Nova avaliação
          </Button>
        )}
      </div>

      {isLoading && <p className="text-sm text-[var(--hub-muted)]">Carregando avaliações...</p>}

      {!isLoading && data?.athlete && (
        <>
          <ProfileHero
            eyebrow="Perfil físico"
            name={data.athlete.full_name}
            meta={[data.athlete.position, data.athlete.category, data.athlete.team].filter((v): v is string => Boolean(v))}
          >
            {avg != null && <IptvBadge value={avg} label="IPF geral" />}
          </ProfileHero>

          {assessments.length > 0 &&
            (() => {
              const latest = assessments[assessments.length - 1]
              const previous = assessments[assessments.length - 2]
              const scores = pillarScores(latest)
              const prevScores = previous ? pillarScores(previous) : null
              const radarData = PILLARS.map((p) => ({
                pilar: p.label,
                atual: scores[p.key] ?? 0,
                anterior: prevScores ? (prevScores[p.key] ?? 0) : null,
              }))
              return (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
                  <HubCard
                    className="lg:col-span-3"
                    title="Pilares físicos"
                    description={`Avaliação mais recente • ${new Date(latest.assessment_date).toLocaleDateString("pt-BR")}`}
                    icon={RadarIcon}
                  >
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={radarData} outerRadius="72%">
                          <PolarGrid stroke="var(--hub-border-strong)" />
                          <PolarAngleAxis dataKey="pilar" tick={{ fontSize: 12, fill: "var(--hub-text)", fontWeight: 600 }} />
                          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                          {prevScores && (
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
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  </HubCard>
                  <HubCard className="lg:col-span-2" title="Pontuação por pilar" description="Escala de 0 a 100.">
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-3">
                      {PILLARS.map((pillar) => (
                        <div key={pillar.key} className="flex flex-col items-center gap-1.5 text-center">
                          <ScoreRing value={scores[pillar.key]} size={64} stroke={7} />
                          <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--hub-muted)]">
                            {pillar.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </HubCard>
                </div>
              )
            })()}

          {/* Formulário de nova avaliação */}
          {showForm && (
            <HubCard
              title={
                <span className="flex items-center gap-2">
                  <Dumbbell className="size-4 text-[var(--hub-accent)]" />
                  Nova avaliação física
                </span>
              }
              description="Preencha apenas os testes que possuir. Cada pilar entra no IPF com peso igual, a partir dos testes informados."
            >
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--hub-muted)]" htmlFor="assessment_date">
                    Data da avaliação
                  </label>
                  <input
                    id="assessment_date"
                    name="assessment_date"
                    type="date"
                    defaultValue={todayISO()}
                    className="w-full rounded-lg border border-[var(--hub-border)] bg-[var(--hub-bg-deep)] px-3 py-2 text-sm text-[var(--hub-text)] sm:max-w-xs"
                  />
                </div>
                {PILLARS.map((pillar) => (
                  <fieldset key={pillar.key} className="rounded-xl border border-[var(--hub-border)] p-4">
                    <legend className="px-2 text-sm font-semibold text-[var(--hub-text)]">{pillar.label}</legend>
                    <p className="mb-3 text-xs text-[var(--hub-muted)]">{pillar.description}</p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {metricsForPillar(pillar.key).map((def) => (
                        <div key={def.key}>
                          <label className="mb-1 block text-xs font-medium text-[var(--hub-muted)]" htmlFor={def.key}>
                            {def.label} <span className="text-[var(--hub-muted)]/70">({def.unit})</span>
                          </label>
                          <input
                            id={def.key}
                            name={def.key}
                            type="number"
                            step="any"
                            inputMode="decimal"
                            placeholder="—"
                            className="w-full rounded-lg border border-[var(--hub-border)] bg-[var(--hub-bg-deep)] px-3 py-2 text-sm text-[var(--hub-text)]"
                          />
                        </div>
                      ))}
                    </div>
                  </fieldset>
                ))}
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--hub-muted)]" htmlFor="notes">
                    Observações
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={2}
                    className="w-full rounded-lg border border-[var(--hub-border)] bg-[var(--hub-bg-deep)] px-3 py-2 text-sm text-[var(--hub-text)]"
                  />
                </div>
                {error && (
                  <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                    {error}
                  </p>
                )}
                <div className="flex gap-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? "Salvando..." : "Salvar avaliação"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={saving}>
                    Cancelar
                  </Button>
                </div>
              </form>
            </HubCard>
          )}

          {assessments.length === 0 && !showForm && (
            <EmptyState
              title="Sem avaliações físicas"
              description="Cadastre a primeira avaliação para começar a acompanhar a evolução física."
            />
          )}

          {series.length > 1 && (
            <HubCard title="Evolução física" description="Índice de Performance Física (IPF) ao longo do tempo." icon={LineChartIcon}>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="ipf-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2494e8" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#2494e8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--hub-border)" vertical={false} />
                    <XAxis dataKey="date" tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="ipf"
                      name="IPF"
                      stroke="#2494e8"
                      strokeWidth={3}
                      fill="url(#ipf-grad)"
                      dot={{ r: 4, fill: "#2494e8", strokeWidth: 0 }}
                      activeDot={{ r: 6 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </HubCard>
          )}

          {/* Histórico de avaliações */}
          {assessments.length > 0 && (
            <HubCard title="Histórico de avaliações" description="Todas as avaliações físicas registradas." icon={ClipboardList}>
              <div className="space-y-3">
                {[...assessments].reverse().map((a) => {
                  const ipf = computeIPF(a)
                  return (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--hub-text)]">
                          {new Date(a.assessment_date).toLocaleDateString("pt-BR")}
                        </p>
                        <p className="truncate text-xs text-[var(--hub-muted)]">
                          {PHYSICAL_METRICS.filter((d) => a[d.key] != null)
                            .map((d) => `${d.label}: ${a[d.key]}${d.unit}`)
                            .join(" · ") || "Sem medidas"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {ipf != null && (
                          <span className="rounded-lg bg-[var(--hub-accent-soft)] px-3 py-1 text-sm font-black tabular-nums text-[var(--hub-accent)]">
                            IPF {ipf}
                          </span>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(a.id)}
                          aria-label="Excluir avaliação"
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </HubCard>
          )}
        </>
      )}
    </div>
  )
}
