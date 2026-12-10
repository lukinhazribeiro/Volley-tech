"use client"

import { useState } from "react"
import useSWR, { useSWRConfig } from "swr"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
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
import {
  BackButton,
  EmptyState,
  EvolutionRow,
  FUND_COLORS,
  HubCard,
  IptvBadge,
  KpiTile,
  PageHeader,
  ProfileHero,
  Avatar,
  ScoreRing,
  chartAxisTick,
  chartTooltipStyle,
} from "./ui"
import { listTeams, listEntriesForTeam, listAthletes, deleteAthlete } from "@/lib/hub/data"
import { buildChapters, overallTrend } from "@/lib/hub/aggregate"
import { aggregateFundamentals, FUNDAMENTALS, FUNDAMENTAL_LABELS, successRate, trendFrom } from "@/lib/hub/stats"
import { computeIPTV, generateEvaluation } from "@/lib/hub/intelligence"
import { Button } from "@/components/ui/button"
import {
  BarChart3,
  FileDown,
  Layers,
  ListChecks,
  Radar as RadarIcon,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  ChevronRight,
} from "lucide-react"

export function IptvEquipe() {
  const [team, setTeam] = useState<string>("")
  const [teamQuery, setTeamQuery] = useState("")
  const [season, setSeason] = useState<string>("all")
  const [competition, setCompetition] = useState<string>("all")
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState("")
  const { mutate } = useSWRConfig()

  const { data: teams } = useSWR("hub-teams", listTeams)
  const { data: athletes } = useSWR("hub-athletes-picker", listAthletes)
  const { data: entries, isLoading } = useSWR(team ? ["hub-team-entries", team] : null, () =>
    listEntriesForTeam(team),
  )

  const filtered = (entries ?? []).filter(
    (e) => (season === "all" || e.season === season) && (competition === "all" || e.competition === competition),
  )

  const nameById = new Map((athletes ?? []).map((a) => [a.id, a]))
  const byAthlete = new Map<string, typeof filtered>()
  for (const e of filtered) {
    if (!e.athlete_id) continue
    const list = byAthlete.get(e.athlete_id) ?? []
    list.push(e)
    byAthlete.set(e.athlete_id, list)
  }
  const players = Array.from(byAthlete.entries())
    .map(([id, list]) => {
      const agg = aggregateFundamentals(list.map((e) => e.stats))
      const athlete = nameById.get(id)
      const fallback = list[0]?.player_number != null ? `Atleta ${list[0].player_number}` : "Atleta"
      return {
        id,
        name: athlete?.full_name ?? fallback,
        position: athlete?.position ?? "",
        iptv: computeIPTV(agg),
        chapters: list.length,
      }
    })
    .sort((a, b) => b.iptv - a.iptv)

  async function handleDeletePlayer(id: string) {
    setDeletingId(id)
    setDeleteError("")
    try {
      await deleteAthlete(id)
      setConfirmingId(null)
      await Promise.all([
        mutate(["hub-team-entries", team]),
        mutate("hub-teams"),
        mutate("hub-athletes-picker"),
        mutate("hub-athletes-showcase"),
      ])
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Não foi possível excluir a atleta.")
    } finally {
      setDeletingId(null)
    }
  }

  const seasons = Array.from(new Set((entries ?? []).map((e) => e.season).filter(Boolean))) as string[]
  const competitions = Array.from(new Set((entries ?? []).map((e) => e.competition).filter(Boolean))) as string[]

  const chapters = buildChapters(filtered)
  const overall = filtered.length > 0 ? aggregateFundamentals(filtered.map((e) => e.stats)) : null
  const { trend } = overallTrend(chapters)
  const athleteCount = new Set(filtered.map((e) => e.athlete_id).filter(Boolean)).size

  const barData = overall
    ? FUNDAMENTALS.filter((k) => overall[k].total > 0).map((k) => ({
        key: k,
        name: FUNDAMENTAL_LABELS[k],
        pct: successRate(overall[k]),
      }))
    : []

  const last = chapters[chapters.length - 1]
  const prev = chapters[chapters.length - 2]
  const evaluation =
    overall && last
      ? generateEvaluation({
          athleteName: team,
          position: "",
          current: last.fundamentals,
          previous: prev?.fundamentals,
        })
      : ""

  if (!team) {
    const teamList = teams ?? []
    const q = teamQuery.trim().toLowerCase()
    const visibleTeams = q ? teamList.filter((t) => t.team.toLowerCase().includes(q)) : teamList
    return (
      <div>
        <PageHeader
          eyebrow="Índice técnico"
          title="IPTV Equipe"
          description="Escolha uma equipe para ver o índice técnico, a evolução dos fundamentos e o ranking das atletas."
        />

        {teamList.length > 6 && (
          <div className="mb-4 flex max-w-sm items-center gap-2 rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] px-3 py-2.5">
            <Search className="size-4 shrink-0 text-[var(--hub-muted)]" />
            <input
              value={teamQuery}
              onChange={(e) => setTeamQuery(e.target.value)}
              placeholder="Buscar equipe…"
              aria-label="Buscar equipe"
              className="w-full bg-transparent text-sm text-[var(--hub-text)] outline-none placeholder:text-[var(--hub-muted)]"
            />
          </div>
        )}

        {visibleTeams.length === 0 ? (
          <EmptyState
            title={teamList.length === 0 ? "Nenhuma equipe" : "Nada encontrado"}
            description={
              teamList.length === 0
                ? "Importe scouts para registrar equipes no Volley Tech."
                : "Nenhuma equipe corresponde à busca."
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleTeams.map((t) => (
              <button
                key={t.team}
                type="button"
                onClick={() => {
                  setTeam(t.team)
                  setSeason("all")
                  setCompetition("all")
                }}
                className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-[var(--hub-border-strong)] bg-gradient-to-br from-[var(--hub-surface)] to-[var(--hub-bg-deep)] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--hub-accent)]/70 hover:shadow-lg hover:shadow-black/30"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--hub-accent-soft)]">
                  <Users className="size-6 text-[var(--hub-accent)]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-extrabold uppercase italic tracking-tight text-[var(--hub-text)]">
                    {t.team}
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-[var(--hub-bg-deep)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--hub-muted)]">
                      {t.athletes} atleta(s)
                    </span>
                    <span className="rounded-md bg-[var(--hub-bg-deep)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--hub-muted)]">
                      {t.entries} capítulo(s)
                    </span>
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-[var(--hub-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--hub-accent)]" />
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  const selectCls =
    "h-10 w-full rounded-lg border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] px-3 text-sm font-semibold text-[var(--hub-text)] outline-none focus:border-[var(--hub-accent)]"

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton onClick={() => setTeam("")}>Todas as equipes</BackButton>
        {chapters.length > 0 && (
          <Button onClick={() => window.print()} variant="outline" className="gap-2 bg-transparent">
            <FileDown className="size-4" />
            Gerar PDF
          </Button>
        )}
      </div>

      <HubCard>
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-36 flex-1 sm:max-w-52">
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]" htmlFor="team-season">
              Temporada
            </label>
            <select id="team-season" value={season} onChange={(e) => setSeason(e.target.value)} className={selectCls}>
              <option value="all">Todas</option>
              {seasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-40 flex-1 sm:max-w-64">
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]" htmlFor="team-comp">
              Competição
            </label>
            <select id="team-comp" value={competition} onChange={(e) => setCompetition(e.target.value)} className={selectCls}>
              <option value="all">Todas</option>
              {competitions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </HubCard>

      {isLoading && <div className="h-36 animate-pulse rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]" />}

      {!isLoading && filtered.length === 0 && (
        <EmptyState title="Sem dados" description="Não há histórico para os filtros selecionados." />
      )}

      {!isLoading && overall && filtered.length > 0 && (
        <>
          <ProfileHero
            eyebrow="Perfil da equipe"
            name={team}
            avatar={
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--hub-accent)] to-[oklch(0.58_0.19_35)]">
                <Users className="size-8 text-[var(--hub-bg)]" />
              </span>
            }
          >
            <IptvBadge value={computeIPTV(overall)} trend={trend} label="IPTV equipe" />
          </ProfileHero>

          <div className="grid grid-cols-3 gap-3">
            <KpiTile icon={Users} label="Atletas" value={athleteCount} />
            <KpiTile icon={Layers} label="Capítulos" value={filtered.length} />
            <KpiTile icon={Trophy} label="Competições" value={chapters.length} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <HubCard title="Aproveitamento por fundamento" description="Média da equipe." icon={BarChart3}>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--hub-border)" vertical={false} />
                    <XAxis dataKey="name" tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "var(--hub-bg-deep)" }} />
                    <Bar dataKey="pct" name="Aproveitamento (%)" radius={[8, 8, 0, 0]} maxBarSize={56}>
                      {barData.map((d) => (
                        <Cell key={d.key} fill={FUND_COLORS[d.key]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </HubCard>

            <HubCard title="Perfil da equipe" description="Visão geral dos 5 fundamentos." icon={RadarIcon}>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={barData} outerRadius="72%">
                    <PolarGrid stroke="var(--hub-border-strong)" />
                    <PolarAngleAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--hub-text)", fontWeight: 600 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar name="Aproveitamento (%)" dataKey="pct" stroke="#ff8a00" fill="#ff8a00" fillOpacity={0.3} strokeWidth={2.5} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </HubCard>
          </div>

          <HubCard
            title="Indicadores"
            description="Percentual e tendência entre a última e a penúltima competição."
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
            title="Ranking de atletas"
            description="IPTV individual de cada jogadora. Use a lixeira para remover uma atleta do histórico."
            icon={Trophy}
          >
            {deleteError && (
              <p className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {deleteError}
              </p>
            )}
            {players.length === 0 ? (
              <p className="text-sm text-[var(--hub-muted)]">Sem atletas para os filtros selecionados.</p>
            ) : (
              <ul className="space-y-2">
                {players.map((p, idx) => (
                  <li
                    key={p.id}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                      idx === 0
                        ? "border-[var(--hub-accent)]/50 bg-[var(--hub-accent-soft)]"
                        : "border-[var(--hub-border)] bg-[var(--hub-bg-deep)]"
                    }`}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-black ${
                        idx === 0 ? "bg-[var(--hub-accent)] text-[var(--hub-bg)]" : "bg-[var(--hub-surface)] text-[var(--hub-muted)]"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <Avatar name={p.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold uppercase italic tracking-tight text-[var(--hub-text)]">
                        {p.name}
                      </p>
                      <p className="truncate text-xs text-[var(--hub-muted)]">
                        {[p.position, `${p.chapters} capítulo(s)`].filter(Boolean).join(" • ")}
                      </p>
                    </div>
                    <ScoreRing value={p.iptv} size={50} stroke={6} />
                    {confirmingId === p.id ? (
                      <span className="flex items-center gap-2">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeletePlayer(p.id)}
                          disabled={deletingId === p.id}
                        >
                          {deletingId === p.id ? "Excluindo..." : "Excluir"}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setConfirmingId(null)} disabled={deletingId === p.id}>
                          Cancelar
                        </Button>
                      </span>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setConfirmingId(p.id)}
                        aria-label={`Excluir ${p.name}`}
                        title="Excluir atleta do histórico"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </HubCard>

          <HubCard
            title="Avaliação Inteligente"
            description="Texto gerado automaticamente a partir dos dados de scout da equipe."
            icon={Sparkles}
          >
            <p className="text-pretty leading-relaxed text-[var(--hub-text)]">{evaluation}</p>
          </HubCard>
        </>
      )}
    </div>
  )
}
