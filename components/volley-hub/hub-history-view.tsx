"use client"

import { useState } from "react"
import useSWR from "swr"
import { useSearchParams } from "next/navigation"
import { ChevronRight, Eye, FileUp, FolderOpen, Trophy, Zap, type LucideIcon } from "lucide-react"
import { listAllEntries, listAthletes } from "@/lib/hub/data"
import { Avatar, EmptyState, PageHeader, SectionTitle } from "./ui"
import { ImportWizard } from "./import-wizard"
import type { HubAthlete, HubHistoryEntry } from "@/lib/hub/types"

async function loadHistory() {
  const [athletes, entries] = await Promise.all([listAthletes(), listAllEntries()])
  return { athletes, entries }
}

type WizardMode = "local" | "action" | "observe" | "vha"

const IMPORT_TOOLS: { mode: WizardMode; icon: LucideIcon; title: string; text: string }[] = [
  {
    mode: "local",
    icon: FolderOpen,
    title: "Scout Volleyball",
    text: "Lê as partidas salvas na sua conta e associa as atletas por nome, equipe e categoria.",
  },
  {
    mode: "action",
    icon: Zap,
    title: "Scout Action",
    text: "Traz a coleta rápida (TG/TP/TE) por atleta. O IPTV usa o modo bruto TP/(TP+TE).",
  },
  {
    mode: "observe",
    icon: Eye,
    title: "Observe Volleyball",
    text: "Fundamentos, IPTV e TGP por atleta, de partidas concluídas ou em andamento.",
  },
  {
    mode: "vha",
    icon: FileUp,
    title: "Arquivo .vha",
    text: "Volley History Archive. Localiza a atleta e acrescenta os capítulos à linha do tempo.",
  },
]

export function HubHistoryView() {
  const { data, isLoading, mutate } = useSWR("hub-history", loadHistory)
  const searchParams = useSearchParams()
  const preselectId = searchParams.get("jogo")
  const [wizardMode, setWizardMode] = useState<WizardMode | null>(
    searchParams.get("importar") === "observe" ? "observe" : null,
  )

  const athletes: HubAthlete[] = data?.athletes ?? []
  const entries: HubHistoryEntry[] = data?.entries ?? []

  const byAthlete = athletes
    .map((a) => ({ athlete: a, entries: entries.filter((e) => e.athlete_id === a.id) }))
    .filter((x) => x.entries.length > 0)

  return (
    <div>
      <PageHeader
        eyebrow="Dados"
        title="Histórico"
        description="Importe scouts do Scout Volleyball, Scout Action, Observe Volleyball ou arquivos .vha. O histórico original nunca é modificado."
      />

      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {IMPORT_TOOLS.map(({ mode, icon: Icon, title, text }) => (
          <button
            key={mode}
            type="button"
            onClick={() => setWizardMode(mode)}
            className="group flex flex-col rounded-2xl border border-[var(--hub-border-strong)] bg-gradient-to-br from-[var(--hub-surface)] to-[var(--hub-bg-deep)] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--hub-accent)]/70"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--hub-accent-soft)]">
              <Icon className="size-5 text-[var(--hub-accent)]" />
            </span>
            <span className="mt-3 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--hub-muted)]">Importar</span>
            <span className="text-base font-extrabold uppercase italic tracking-tight text-[var(--hub-text)]">{title}</span>
            <span className="mt-1.5 flex-1 text-pretty text-xs leading-relaxed text-[var(--hub-muted)]">{text}</span>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[var(--hub-accent)]">
              Começar
              <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        ))}
      </div>

      <SectionTitle eyebrow="Organizado por atleta" title="Histórico consolidado" />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]" />
          ))}
        </div>
      ) : byAthlete.length === 0 ? (
        <EmptyState
          title="Nenhum histórico importado"
          description="Use uma das ferramentas acima para trazer scouts para o Volley Tech."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {byAthlete.map(({ athlete, entries: aEntries }) => {
            const groups = new Map<string, HubHistoryEntry[]>()
            for (const e of aEntries) {
              const key = `${e.competition ?? "—"}|${e.season ?? "—"}`
              if (!groups.has(key)) groups.set(key, [])
              groups.get(key)!.push(e)
            }
            return (
              <article
                key={athlete.id}
                className="overflow-hidden rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)]"
              >
                <header className="flex items-center gap-3 border-b border-[var(--hub-border)] px-4 py-3">
                  <Avatar name={athlete.full_name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-extrabold uppercase italic tracking-tight text-[var(--hub-text)]">
                      {athlete.full_name}
                    </h3>
                    <p className="truncate text-xs text-[var(--hub-muted)]">
                      {[athlete.position, athlete.team, athlete.category].filter(Boolean).join(" • ") || "—"}
                    </p>
                  </div>
                  <span className="rounded-md bg-[var(--hub-accent-soft)] px-2 py-1 text-[11px] font-bold text-[var(--hub-accent)]">
                    {groups.size} capítulo(s)
                  </span>
                </header>
                <ul className="divide-y divide-[var(--hub-border)]">
                  {Array.from(groups.entries()).map(([key, list]) => {
                    const [competition, season] = key.split("|")
                    return (
                      <li key={key} className="flex items-center gap-3 px-4 py-2.5">
                        <Trophy className="size-4 shrink-0 text-[var(--hub-accent)]" />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--hub-text)]">
                          {competition}
                        </span>
                        <span className="shrink-0 rounded-md bg-[var(--hub-bg-deep)] px-2 py-0.5 text-[11px] font-semibold text-[var(--hub-muted)]">
                          {season}
                        </span>
                        <span className="hidden shrink-0 text-xs text-[var(--hub-muted)] sm:block">
                          {list[0].team}
                          {list[0].player_number != null ? ` • #${list[0].player_number}` : ""}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </article>
            )
          })}
        </div>
      )}

      {wizardMode && (
        <ImportWizard
          mode={wizardMode}
          preselectId={wizardMode === "observe" ? preselectId : null}
          onClose={() => setWizardMode(null)}
          onDone={() => {
            setWizardMode(null)
            mutate()
          }}
        />
      )}
    </div>
  )
}
