"use client"

import { useState } from "react"
import useSWR from "swr"
import { Activity, Dumbbell, Layers, Target } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AthleteGrid } from "./athlete-grid"
import {
  BackButton,
  EmptyState,
  HubCard,
  PageHeader,
  ProfileHero,
  ScoreRing,
  chartAxisTick,
  chartTooltipStyle,
} from "./ui"
import { getAthlete, listEntriesForAthlete } from "@/lib/hub/data"
import { listAssessments } from "@/lib/hub/physical"
import { computeIGD, igdLabel } from "@/lib/hub/igd"

type IconType = typeof Activity

const PART_COLORS = { iptv: "#ff8a00", ipf: "#2494e8", tgp: "#34d399" }

/** Card de uma parcela do IGD (IPTV, IPF ou TGP) com anel e legenda. */
function PartCard({
  icon: Icon,
  label,
  value,
  hint,
  color,
}: {
  icon: IconType
  label: string
  value: number | null
  hint: string
  color: string
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] p-4">
      <ScoreRing value={value} size={80} stroke={9} color={color} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-[var(--hub-muted)]">
          <Icon className="size-3.5" style={{ color }} />
          <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[var(--hub-muted)]">{hint}</p>
      </div>
    </div>
  )
}

export function IgdAtleta({ initialAthleteId }: { initialAthleteId?: string }) {
  const [athleteId, setAthleteId] = useState<string | undefined>(initialAthleteId)

  const { data, isLoading } = useSWR(athleteId ? ["igd-atleta", athleteId] : null, async () => {
    const [athlete, entries, assessments] = await Promise.all([
      getAthlete(athleteId!),
      listEntriesForAthlete(athleteId!),
      listAssessments(athleteId!),
    ])
    return { athlete, entries, assessments }
  })

  const parts = data ? computeIGD(data.entries, data.assessments) : null

  if (!athleteId) {
    return (
      <div>
        <PageHeader
          eyebrow="Índice geral"
          title="IGD Geral"
          description="Escolha uma atleta para ver o Índice Geral de Desenvolvimento (IPTV + IPF + Último TGP)."
        />
        <AthleteGrid onSelect={setAthleteId} />
      </div>
    )
  }

  const chartData = parts
    ? [
        { name: "IPTV", value: parts.iptv, color: PART_COLORS.iptv },
        { name: "IPF", value: parts.ipf, color: PART_COLORS.ipf },
        { name: "TGP", value: parts.tgp, color: PART_COLORS.tgp },
        { name: "IGD", value: parts.igd, color: "#fff" },
      ].filter((d) => d.value != null)
    : []

  return (
    <div className="space-y-5">
      <BackButton onClick={() => setAthleteId(undefined)} />

      {isLoading && <div className="h-48 animate-pulse rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]" />}

      {!isLoading && data?.athlete && parts && (
        <>
          <ProfileHero
            eyebrow="Índice Geral de Desenvolvimento"
            name={data.athlete.full_name}
            meta={[data.athlete.position, data.athlete.category, data.athlete.team].filter((v): v is string => Boolean(v))}
          >
            <div className="flex items-center gap-4 rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] py-3 pl-5 pr-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">Classificação</p>
                <p className="text-lg font-black uppercase italic tracking-tight text-[var(--hub-accent)]">
                  {igdLabel(parts.igd)}
                </p>
              </div>
              <ScoreRing value={parts.igd} size={100} stroke={11} color="#ff8a00" label="IGD" />
            </div>
          </ProfileHero>

          <HubCard
            title="Composição do índice"
            description="O IGD é a soma das parcelas disponíveis, recalculado a cada novo scout ou avaliação física."
            icon={Layers}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <PartCard icon={Activity} label="Média IPTV" value={parts.iptv} hint="Desempenho técnico nos scouts" color={PART_COLORS.iptv} />
              <PartCard icon={Dumbbell} label="Média IPF" value={parts.ipf} hint="Desempenho físico nas avaliações" color={PART_COLORS.ipf} />
              <PartCard icon={Target} label="Último TGP" value={parts.tgp} hint="Mesmo valor da planilha do scout" color={PART_COLORS.tgp} />
            </div>
          </HubCard>

          {chartData.length > 1 && (
            <HubCard title="Comparativo das parcelas" description="Cada parcela frente ao índice geral.">
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--hub-border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ ...chartAxisTick, fontWeight: 700 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={chartAxisTick} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "var(--hub-bg-deep)" }} />
                    <Bar dataKey="value" name="Valor" radius={[8, 8, 0, 0]} maxBarSize={72}>
                      {chartData.map((d) => (
                        <Cell key={d.name} fill={d.name === "IGD" ? "var(--hub-text)" : d.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </HubCard>
          )}

          {parts.igd == null && (
            <EmptyState
              title="Ainda sem dados"
              description="Importe scouts (IPTV) ou cadastre avaliações físicas (IPF) para gerar o IGD desta atleta."
            />
          )}
        </>
      )}
    </div>
  )
}
