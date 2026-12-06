"use client"

import { useState } from "react"
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, MoreVertical, Volleyball } from "lucide-react"
import { VolleyTechLogo } from "@/components/hub/volley-tech-logo"
import type { Team, TeamNames } from "@/lib/attack/volley-stats"

const TEAM_BG: Record<Team, string> = {
  A: "bg-[#2f7bff]",
  B: "bg-[#ff8a00]",
}

export interface MenuAction {
  label: string
  icon: React.ReactNode
  onClick: () => void
  tone?: "danger"
}

export function CollectorHeader({ actions }: { actions: MenuAction[] }) {
  const [open, setOpen] = useState(false)
  return (
    <header className="relative flex items-center gap-3 border-b border-[rgba(47,123,255,0.4)] pb-3">
      <VolleyTechLogo className="h-10 w-10 shrink-0" />
      <span className="text-xl font-black italic tracking-tight">
        VOLLEY<span className="text-[var(--atk-orange)]">TECH</span>
      </span>
      <span className="h-9 w-px bg-[rgba(238,243,255,0.35)]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-extrabold leading-tight">Attack Position</h1>
        <p className="truncate text-xs text-[var(--atk-muted)]">VolleyStats</p>
      </div>
      <button
        type="button"
        className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
        aria-label="Abrir menu de ações"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreVertical className="size-5" aria-hidden="true" />
      </button>
      {open && (
        <ul className="atk-panel absolute right-0 top-12 z-30 flex min-w-52 flex-col gap-1 p-2" role="menu">
          {actions.map((action) => (
            <li key={action.label} role="none">
              <button
                type="button"
                role="menuitem"
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10 ${
                  action.tone === "danger" ? "text-red-300" : ""
                }`}
                onClick={() => {
                  setOpen(false)
                  action.onClick()
                }}
              >
                {action.icon}
                {action.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </header>
  )
}

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="atk-pill" onClick={onClick}>
      <ArrowLeft className="size-4" aria-hidden="true" />
      Voltar
    </button>
  )
}

export function StepTitle({
  icon,
  children,
  right,
}: {
  icon?: React.ReactNode
  children: React.ReactNode
  right?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex min-w-0 items-center gap-3 text-2xl font-extrabold leading-tight text-balance">
        {icon ?? <span className="h-9 w-2.5 shrink-0 rounded-full bg-[var(--atk-orange)]" aria-hidden="true" />}
        {children}
      </h2>
      {right}
    </div>
  )
}

export function TeamChip({
  team,
  teamNames,
  onChange,
}: {
  team: Team
  teamNames: TeamNames
  onChange?: (team: Team) => void
}) {
  const [open, setOpen] = useState(false)
  const content = (
    <>
      <span className={`flex size-8 items-center justify-center rounded-full text-base font-extrabold text-white ${TEAM_BG[team]}`}>
        {team}
      </span>
      <span className="max-w-28 truncate text-base font-bold">Equipe: {teamNames[team]}</span>
      {onChange && <ChevronDown className="size-5" aria-hidden="true" />}
    </>
  )
  if (!onChange) {
    return (
      <div className="atk-pill shrink-0 py-1.5" aria-label={`Equipe selecionada: ${teamNames[team]}`}>
        {content}
      </div>
    )
  }
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        className="atk-pill py-1.5"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {content}
      </button>
      {open && (
        <ul className="atk-panel absolute right-0 top-12 z-30 flex min-w-44 flex-col gap-1 p-2" role="listbox">
          {(["A", "B"] as Team[]).map((t) => (
            <li key={t} role="option" aria-selected={t === team}>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-white/10"
                onClick={() => {
                  setOpen(false)
                  onChange(t)
                }}
              >
                <span className={`flex size-6 items-center justify-center rounded-full text-xs font-extrabold text-white ${TEAM_BG[t]}`}>
                  {t}
                </span>
                {teamNames[t]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Scoreboard({
  teamNames,
  score,
  setNumber,
  onSetChange,
}: {
  teamNames: TeamNames
  score: Record<Team, number>
  setNumber: number
  onSetChange: (next: number) => void
}) {
  return (
    <div className="atk-scoreboard flex items-center justify-between gap-1 px-3 py-3 sm:px-5" role="group" aria-label="Placar do set">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Volleyball className="size-9 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="truncate text-lg font-extrabold">{teamNames.A}</p>
          <span className="block h-1 w-14 rounded-full bg-[#38bdf8]" />
        </div>
      </div>
      <p className="px-2 text-6xl font-black leading-none tabular-nums" aria-label={`${teamNames.A} ${score.A} pontos`}>
        {score.A}
      </p>
      <div className="flex flex-col items-center gap-1 border-x border-white/30 px-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="rounded-full p-1 hover:bg-white/15 disabled:opacity-40"
            aria-label="Set anterior"
            disabled={setNumber <= 1}
            onClick={() => onSetChange(setNumber - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="text-sm font-extrabold">SET {setNumber}</span>
          <button
            type="button"
            className="rounded-full p-1 hover:bg-white/15 disabled:opacity-40"
            aria-label="Próximo set"
            disabled={setNumber >= 5}
            onClick={() => onSetChange(setNumber + 1)}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
        <span className="rounded-full border border-white/70 bg-black/25 px-3 text-sm font-bold tabular-nums">
          {score.A} – {score.B}
        </span>
      </div>
      <p className="px-2 text-6xl font-black leading-none tabular-nums" aria-label={`${teamNames.B} ${score.B} pontos`}>
        {score.B}
      </p>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        <div className="min-w-0 text-right">
          <p className="truncate text-lg font-extrabold">{teamNames.B}</p>
          <span className="ml-auto block h-1 w-14 rounded-full bg-[#ffd08a]" />
        </div>
        <Volleyball className="size-9 shrink-0" aria-hidden="true" />
      </div>
    </div>
  )
}
