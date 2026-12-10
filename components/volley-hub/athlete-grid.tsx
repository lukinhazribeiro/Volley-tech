"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { ArrowUpDown, ChevronRight, Layers, Search } from "lucide-react"
import type { HubAthlete } from "@/lib/hub/types"
import { listAllEntries, listAthletes } from "@/lib/hub/data"
import { aggregateFundamentals } from "@/lib/hub/stats"
import { computeIPTV } from "@/lib/hub/intelligence"
import { Avatar, EmptyState, ScoreRing } from "./ui"

interface AthleteSummary {
  athlete: HubAthlete
  chapters: number
  iptv: number | null
}

async function loadGridData() {
  const [athletes, entries] = await Promise.all([listAthletes(), listAllEntries()])
  return { athletes, entries }
}

/**
 * Vitrine de atletas registradas: cartões com avatar, equipe, categoria e o
 * IPTV de cada atleta em anel. Filtro por categoria, busca e ordenação.
 */
export function AthleteGrid({ onSelect }: { onSelect: (id: string) => void }) {
  const { data, isLoading } = useSWR("hub-athletes-showcase", loadGridData)
  const [category, setCategory] = useState<string>("all")
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<"name" | "iptv">("name")

  const summaries = useMemo<AthleteSummary[]>(() => {
    if (!data) return []
    const byAthlete = new Map<string, typeof data.entries>()
    for (const e of data.entries) {
      if (!e.athlete_id) continue
      const list = byAthlete.get(e.athlete_id) ?? []
      list.push(e)
      byAthlete.set(e.athlete_id, list)
    }
    return data.athletes.map((athlete) => {
      const list = byAthlete.get(athlete.id) ?? []
      const iptv = list.length > 0 ? computeIPTV(aggregateFundamentals(list.map((e) => e.stats)), athlete.position) : null
      return { athlete, chapters: list.length, iptv }
    })
  }, [data])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const s of summaries) if (s.athlete.category?.trim()) set.add(s.athlete.category.trim())
    return Array.from(set).sort((x, y) => x.localeCompare(y, "pt-BR"))
  }, [summaries])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = summaries.filter(({ athlete: a }) => {
      const matchCat = category === "all" || (a.category?.trim() || "") === category
      const matchQuery = !q || a.full_name.toLowerCase().includes(q) || (a.team?.toLowerCase().includes(q) ?? false)
      return matchCat && matchQuery
    })
    if (sort === "iptv") return [...list].sort((a, b) => (b.iptv ?? -1) - (a.iptv ?? -1))
    return list
  }, [summaries, category, query, sort])

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-28 animate-pulse rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]"
          />
        ))}
      </div>
    )
  }

  if (summaries.length === 0) {
    return (
      <EmptyState
        title="Nenhuma atleta registrada"
        description="Importe um scout no menu de importação para que as atletas apareçam aqui."
      />
    )
  }

  return (
    <div className="space-y-4">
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
        <button
          type="button"
          onClick={() => setSort((s) => (s === "name" ? "iptv" : "name"))}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-[var(--hub-muted)] transition-colors hover:border-[var(--hub-accent)] hover:text-[var(--hub-text)]"
        >
          <ArrowUpDown className="size-3.5" />
          {sort === "name" ? "Ordem alfabética" : "Maior IPTV"}
        </button>
        <span className="ml-auto text-xs font-semibold text-[var(--hub-muted)]">
          {filtered.length} de {summaries.length} atleta(s)
        </span>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
          <CategoryChip label="Todas" active={category === "all"} onClick={() => setCategory("all")} />
          {categories.map((c) => (
            <CategoryChip key={c} label={c} active={category === c} onClick={() => setCategory(c)} />
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState title="Nenhuma atleta encontrada" description="Ajuste a busca ou o filtro de categoria." />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s) => (
            <AthleteCard key={s.athlete.id} summary={s} onClick={() => onSelect(s.athlete.id)} />
          ))}
        </div>
      )}
    </div>
  )
}

function CategoryChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-lg border px-3 py-1.5 text-xs font-extrabold uppercase italic tracking-wide transition-colors ${
        active
          ? "border-[var(--hub-accent)] bg-[var(--hub-accent)] text-[var(--hub-bg)]"
          : "border-[var(--hub-border-strong)] bg-[var(--hub-surface)] text-[var(--hub-muted)] hover:text-[var(--hub-text)]"
      }`}
    >
      {label}
    </button>
  )
}

function AthleteCard({ summary, onClick }: { summary: AthleteSummary; onClick: () => void }) {
  const { athlete, chapters, iptv } = summary
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-[var(--hub-border-strong)] bg-gradient-to-br from-[var(--hub-surface)] to-[var(--hub-bg-deep)] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--hub-accent)]/70 hover:shadow-lg hover:shadow-black/30"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1 origin-top scale-y-0 bg-[var(--hub-accent)] transition-transform duration-200 group-hover:scale-y-100"
      />
      <Avatar name={athlete.full_name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-extrabold uppercase italic tracking-tight text-[var(--hub-text)]">
          {athlete.full_name}
        </span>
        <span className="mt-0.5 block truncate text-xs text-[var(--hub-muted)]">
          {[athlete.position, athlete.team].filter(Boolean).join(" • ") || "Sem equipe"}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          {athlete.category && (
            <span className="rounded-md bg-[var(--hub-accent-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--hub-accent)]">
              {athlete.category}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--hub-bg-deep)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--hub-muted)]">
            <Layers className="size-3" />
            {chapters} capítulo(s)
          </span>
        </span>
      </span>
      <div className="flex shrink-0 flex-col items-center">
        <ScoreRing value={iptv} size={58} stroke={6} />
        <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">IPTV</span>
      </div>
      <ChevronRight className="size-4 shrink-0 text-[var(--hub-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--hub-accent)]" />
    </button>
  )
}
