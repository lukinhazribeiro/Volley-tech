"use client"

import { Check, Hand, Volleyball } from "lucide-react"
import type { Team, TeamNames } from "@/lib/attack/volley-stats"

export function TeamSelect({ teamNames, onSelect }: { teamNames: TeamNames; onSelect: (team: Team) => void }) {
  return (
    <section
      className="atk-panel atk-panel--orange relative overflow-hidden px-4 py-6 text-center"
      style={{
        backgroundImage:
          "radial-gradient(70% 120% at -10% 110%, rgba(255,138,0,0.55), transparent 55%), linear-gradient(180deg, rgba(12,28,62,0.92), rgba(6,15,36,0.92))",
      }}
    >
      <Volleyball
        className="pointer-events-none absolute -right-8 top-1/2 size-44 -translate-y-1/2 text-[rgba(47,123,255,0.22)]"
        aria-hidden="true"
      />
      <h2 className="relative mb-5 text-lg font-extrabold tracking-wide">SELECIONE A EQUIPE</h2>
      <div className="relative flex flex-wrap items-center justify-center gap-5">
        {(["A", "B"] as Team[]).map((team) => (
          <button
            key={team}
            type="button"
            className={`atk-team ${team === "A" ? "atk-team--a" : "atk-team--b"}`}
            onClick={() => onSelect(team)}
            aria-label={`Selecionar ${teamNames[team]}`}
          >
            <b>{team}</b>
            <span>{teamNames[team]}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

export type LiftChoice = "sim" | "erro_saque_adversario" | "erro_passe"

export function LiftQuestion({
  choice,
  onChoose,
}: {
  choice: LiftChoice | null
  onChoose: (choice: LiftChoice) => void
}) {
  const tileClass = (value: LiftChoice, tone: string) =>
    `atk-tile ${tone} ${choice && choice !== value ? "atk-tile--dim" : ""}`
  return (
    <section className="atk-panel p-3" aria-label="Houve levantamento?">
      <div className="grid grid-cols-3 gap-3">
        <button
          type="button"
          className={tileClass("sim", "atk-tile--green")}
          aria-pressed={choice === "sim"}
          onClick={() => onChoose("sim")}
        >
          <Check className="size-14 stroke-[3]" aria-hidden="true" />
          <strong>Sim</strong>
          <span>Houve levantamento (registrar ataque)</span>
        </button>
        <button
          type="button"
          className={tileClass("erro_saque_adversario", "atk-tile--blue")}
          aria-pressed={choice === "erro_saque_adversario"}
          onClick={() => onChoose("erro_saque_adversario")}
        >
          <Volleyball className="size-12" aria-hidden="true" />
          <strong>Erro de Saque Adversário</strong>
          <span>Ponto da equipe selecionada</span>
        </button>
        <button
          type="button"
          className={tileClass("erro_passe", "atk-tile--red")}
          aria-pressed={choice === "erro_passe"}
          onClick={() => onChoose("erro_passe")}
        >
          <Hand className="size-12" aria-hidden="true" />
          <strong>Erro de Passe</strong>
          <span>A equipe selecionada não conseguiu o passe (gera ponto adversário)</span>
        </button>
      </div>
    </section>
  )
}
