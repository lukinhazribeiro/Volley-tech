"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import Link from "next/link"
import { Avatar, EmptyState, ScoreRing, scoreColor } from "./ui"
import { listAthletes, listEntriesForAthlete, getAthlete } from "@/lib/hub/data"
import { listAssessments } from "@/lib/hub/physical"
import { computeIGD, igdLabel } from "@/lib/hub/igd"
import { getGestaoAthlete } from "@/app/volley-hub/actions/gestao-link"
import { exportAthletePdf } from "@/lib/hub/export-pdf"
import { buildVHA, downloadVHA } from "@/lib/hub/vha"
import type { HubAthlete } from "@/lib/hub/types"
import { Button } from "@/components/ui/button"
import { Archive, ChevronRight, FileDown, FileText, Link2, Loader2, Search, Users } from "lucide-react"

export function HubReports() {
  const { data: athletes, isLoading } = useSWR("hub-athletes", listAthletes)
  const [busy, setBusy] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = athletes ?? []
    if (!q) return list
    return list.filter(
      (a) => a.full_name.toLowerCase().includes(q) || (a.team?.toLowerCase().includes(q) ?? false),
    )
  }, [athletes, query])

  const linkedCount = (athletes ?? []).filter((a) => a.gestao_atleta_id != null).length

  async function handlePdf(id: string) {
    setBusy(`pdf-${id}`)
    try {
      const [athlete, entries, assessments] = await Promise.all([
        getAthlete(id),
        listEntriesForAthlete(id),
        listAssessments(id),
      ])
      if (athlete) {
        const gestao = athlete.gestao_atleta_id != null ? await getGestaoAthlete(athlete.gestao_atleta_id) : null
        await exportAthletePdf(athlete, entries, { assessments, gestao })
      }
    } finally {
      setBusy(null)
    }
  }

  async function handleVha(id: string) {
    setBusy(`vha-${id}`)
    try {
      const [athlete, entries] = await Promise.all([getAthlete(id), listEntriesForAthlete(id)])
      if (athlete) {
        const vha = buildVHA(athlete, entries)
        downloadVHA(athlete.full_name, vha)
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Faixa de contexto */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--hub-border-strong)] bg-gradient-to-br from-[var(--hub-surface)] via-[var(--hub-surface)] to-[var(--hub-bg-deep)] p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-[var(--hub-accent)]/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 flex-1 basis-72">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--hub-accent)]">
              Central de relatórios
            </p>
            <h2 className="mt-1 text-balance text-2xl font-black uppercase italic tracking-tight text-[var(--hub-text)]">
              Relatório completo ou histórico portátil
            </h2>
            <p className="mt-1.5 max-w-xl text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">
              Gere o PDF com todos os índices da atleta ou exporte o histórico esportivo (.vha). O arquivo .vha contém
              apenas dados esportivos — nunca informações financeiras ou administrativas.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-3 sm:w-auto">
            <SummaryStat icon={Users} label="Atletas" value={athletes?.length ?? 0} />
            <SummaryStat icon={Link2} label="Vinculadas à Gestão" value={linkedCount} />
          </div>
        </div>
      </div>

      {/* Busca */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-56 flex-1 items-center gap-2 rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] px-3 py-2.5 sm:max-w-sm">
          <Search className="size-4 shrink-0 text-[var(--hub-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome ou equipe…"
            aria-label="Buscar atleta"
            className="w-full bg-transparent text-sm text-[var(--hub-text)] outline-none placeholder:text-[var(--hub-muted)]"
          />
        </div>
        <span className="ml-auto text-xs font-semibold text-[var(--hub-muted)]">
          {filtered.length} de {athletes?.length ?? 0} atleta(s)
        </span>
      </div>

      {isLoading && (
        <div className="grid gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]"
            />
          ))}
        </div>
      )}

      {!isLoading && (athletes ?? []).length === 0 && (
        <EmptyState
          title="Nenhuma atleta ainda"
          description="Importe históricos do Scout Volleyball para gerar relatórios."
        />
      )}

      {!isLoading && (athletes ?? []).length > 0 && filtered.length === 0 && (
        <EmptyState title="Nenhuma atleta encontrada" description="Ajuste o termo da busca." />
      )}

      <div className="grid gap-3">
        {filtered.map((a) => (
          <AthleteReportCard
            key={a.id}
            athlete={a}
            busy={busy}
            onPdf={() => handlePdf(a.id)}
            onVha={() => handleVha(a.id)}
          />
        ))}
      </div>
    </div>
  )
}

function SummaryStat({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] px-4 py-3">
      <div className="flex items-center gap-1.5 text-[var(--hub-muted)]">
        <Icon className="size-3.5" />
        <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-1 text-3xl font-black tabular-nums leading-none text-[var(--hub-text)]">{value}</p>
    </div>
  )
}

function AthleteReportCard({
  athlete,
  busy,
  onPdf,
  onVha,
}: {
  athlete: HubAthlete
  busy: string | null
  onPdf: () => void
  onVha: () => void
}) {
  const id = athlete.id
  const chips = [athlete.position, athlete.category, athlete.team].filter((v): v is string => Boolean(v))

  // Índices consolidados: IPTV (média por posição), IPF (média física),
  // Último TGP e IGD (média das parcelas disponíveis).
  const { data: indices, isLoading } = useSWR(["report-indices", id], async () => {
    const [entries, assessments] = await Promise.all([listEntriesForAthlete(id), listAssessments(id)])
    return computeIGD(entries, assessments)
  })

  // Dados cadastrais da Gestão, apenas quando a atleta está vinculada.
  const { data: gestao } = useSWR(
    athlete.gestao_atleta_id != null ? ["report-gestao", athlete.gestao_atleta_id] : null,
    () => getGestaoAthlete(athlete.gestao_atleta_id as number),
  )

  const igd = indices?.igd ?? null
  const igdColor = igd != null ? scoreColor(igd) : "var(--hub-border-strong)"

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-[var(--hub-border-strong)] bg-gradient-to-br from-[var(--hub-surface)] to-[var(--hub-bg-deep)] transition-colors hover:border-[var(--hub-accent)]/60">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1" style={{ background: igdColor }} />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-4 p-5 pl-6">
        {/* Identificação */}
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-3.5">
          <Avatar name={athlete.full_name} />
          <div className="min-w-0">
            <Link
              href={`/volley-hub/iptv-atleta?athlete=${id}`}
              className="group/link inline-flex max-w-full items-center gap-1 text-lg font-black uppercase italic tracking-tight text-[var(--hub-text)] transition-colors hover:text-[var(--hub-accent)]"
            >
              <span className="truncate">{athlete.full_name}</span>
              <ChevronRight className="size-4 shrink-0 opacity-0 transition-opacity group-hover/link:opacity-100" />
            </Link>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {chips.length === 0 ? (
                <span className="text-xs text-[var(--hub-muted)]">Sem dados cadastrais</span>
              ) : (
                chips.map((c) => (
                  <span
                    key={c}
                    className="rounded-md border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] px-2 py-0.5 text-[11px] font-semibold text-[var(--hub-muted)]"
                  >
                    {c}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {/* IGD em destaque */}
        <div className="flex items-center gap-3">
          <ScoreRing value={igd} size={76} stroke={8} color={igd != null ? igdColor : undefined} label="IGD" />
          <div className="hidden sm:block">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">Classificação</p>
            <p className="text-sm font-extrabold uppercase italic" style={{ color: igdColor }}>
              {isLoading ? "Calculando…" : igdLabel(igd)}
            </p>
          </div>
        </div>

        {/* Ações */}
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button onClick={onPdf} disabled={!!busy} size="sm" variant="outline" className="flex-1 gap-1.5 bg-transparent sm:flex-none">
            {busy === `pdf-${id}` ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
            PDF
          </Button>
          <Button onClick={onVha} disabled={!!busy} size="sm" className="flex-1 gap-1.5 sm:flex-none">
            {busy === `vha-${id}` ? <Loader2 className="size-4 animate-spin" /> : <Archive className="size-4" />}
            .vha
          </Button>
        </div>
      </div>

      {/* Parcelas do IGD */}
      <div className="grid grid-cols-1 gap-x-8 gap-y-3 border-t border-[var(--hub-border)] bg-[var(--hub-bg-deep)]/40 px-5 py-4 pl-6 sm:grid-cols-3">
        <IndexBar label="IPTV" hint="Técnico" value={indices?.iptv} />
        <IndexBar label="IPF" hint="Físico" value={indices?.ipf} />
        <IndexBar label="TGP" hint="Último registro" value={indices?.tgp} suffix="%" />
      </div>

      {/* Cadastro vinculado */}
      {gestao && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[var(--hub-border)] px-5 py-3 pl-6 text-xs text-[var(--hub-muted)]">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-[var(--hub-accent)]">
            <FileText className="size-3.5" />
            Cadastro (Gestão)
          </span>
          <span>
            Nome: <span className="font-semibold text-[var(--hub-text)]">{gestao.nome}</span>
          </span>
          {gestao.categoria && (
            <span>
              Categoria: <span className="font-semibold text-[var(--hub-text)]">{gestao.categoria}</span>
            </span>
          )}
          {gestao.turma && (
            <span>
              Turma: <span className="font-semibold text-[var(--hub-text)]">{gestao.turma}</span>
            </span>
          )}
          {gestao.dataNascimento && (
            <span>
              Nascimento:{" "}
              <span className="font-semibold text-[var(--hub-text)]">
                {new Date(gestao.dataNascimento).toLocaleDateString("pt-BR")}
              </span>
            </span>
          )}
        </div>
      )}
    </article>
  )
}

function IndexBar({
  label,
  hint,
  value,
  suffix = "",
}: {
  label: string
  hint: string
  value: number | null | undefined
  suffix?: string
}) {
  const has = value != null
  const color = has ? scoreColor(value) : "var(--hub-border-strong)"
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-wider text-[var(--hub-text)]">
          {label} <span className="font-medium normal-case tracking-normal text-[var(--hub-muted)]">· {hint}</span>
        </span>
        <span className="text-base font-black tabular-nums" style={{ color: has ? color : "var(--hub-muted)" }}>
          {has ? `${value}${suffix}` : "—"}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--hub-bg-deep)]">
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${has ? Math.max(0, Math.min(100, value)) : 0}%`, background: color }}
        />
      </div>
    </div>
  )
}
