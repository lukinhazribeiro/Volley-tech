"use client"

import { ArrowRight, Check, Hand, Info, Play, RefreshCw, Target, X } from "lucide-react"
import {
  type AttackOrigin,
  attackOrigins,
  classifyAttack,
  destinationGrid,
} from "@/lib/attack/volley-stats"

export type AttackResult = "ponto" | "certo" | "bloqueado" | "rebote" | "erro"

const RESULTS: {
  value: AttackResult
  label: string
  hint: string
  icon: React.ReactNode
}[] = [
  { value: "ponto", label: "Ponto", hint: "(Ponto direto)", icon: <Check className="size-6 stroke-[3]" aria-hidden="true" /> },
  { value: "certo", label: "Certo", hint: "(Continua a jogada)", icon: <Play className="size-6 fill-current" aria-hidden="true" /> },
  { value: "bloqueado", label: "Bloqueado", hint: "(Ponto do bloqueio)", icon: <Hand className="size-6" aria-hidden="true" /> },
  { value: "rebote", label: "Rebote", hint: "(Bloqueio que volta)", icon: <RefreshCw className="size-6" aria-hidden="true" /> },
  { value: "erro", label: "Erro", hint: "(Ponto do adversário)", icon: <X className="size-6 stroke-[3]" aria-hidden="true" /> },
]

export function AttackRegistration({
  origin,
  destination,
  result,
  onOrigin,
  onDestination,
  onResult,
}: {
  origin: AttackOrigin | null
  destination: number | null
  result: AttackResult | null
  onOrigin: (origin: AttackOrigin) => void
  onDestination: (zone: number) => void
  onResult: (result: AttackResult) => void
}) {
  const classification = origin && destination ? classifyAttack(origin, destination) : null

  return (
    <div className="flex flex-col gap-3">
      <section className="atk-panel p-4" aria-label="Origem e destino">
        <div className="flex items-start justify-center gap-3">
          <div className="min-w-0 flex-1 text-center">
            <h3 className="text-xl font-extrabold leading-tight">ORIGEM</h3>
            <p className="mb-2 text-xs text-[var(--atk-muted)]">(Zona de Ataque)</p>
            <div className="atk-court mx-auto max-w-56">
              <div className="atk-court-grid">
                {attackOrigins.front.map((p) => (
                  <ZoneButton key={p} label={p} selected={origin === p} onClick={() => onOrigin(p)} ariaLabel={`Origem ${p}`} />
                ))}
              </div>
              <div className="atk-net" aria-hidden="true" />
              <div className="atk-court-grid">
                {attackOrigins.back.map((p) => (
                  <ZoneButton key={p} label={p} selected={origin === p} onClick={() => onOrigin(p)} ariaLabel={`Origem ${p}`} />
                ))}
              </div>
            </div>
          </div>
          <ArrowRight className="mt-24 size-8 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-center">
            <h3 className="text-xl font-extrabold leading-tight">DESTINO</h3>
            <p className="mb-2 text-xs text-[var(--atk-muted)]">(9 Zonas)</p>
            <div className="atk-court mx-auto max-w-56">
              <div className="atk-court-grid">
                {destinationGrid.map((z) => (
                  <ZoneButton key={z} label={String(z)} selected={destination === z} onClick={() => onDestination(z)} ariaLabel={`Destino zona ${z}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-sm text-[var(--atk-muted)]" aria-live="polite">
          {classification ? (
            <>
              Tipo de ataque: <b className="text-[var(--atk-orange)]">{classification.label}</b>
            </>
          ) : (
            "Escolha a origem e o destino do ataque."
          )}
        </p>
      </section>

      <section className="atk-panel p-3" aria-label="Resultado do ataque">
        <h3 className="mb-2 flex items-center justify-center gap-2 text-lg font-extrabold">
          <Target className="size-6 text-[var(--atk-orange)]" aria-hidden="true" />
          RESULTADO DO ATAQUE
        </h3>
        <div className="grid grid-cols-5 gap-2">
          {RESULTS.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`atk-res atk-res--${r.value}`}
              aria-pressed={result === r.value}
              onClick={() => onResult(r.value)}
            >
              {r.icon}
              <strong>{r.label}</strong>
              <small>{r.hint}</small>
            </button>
          ))}
        </div>
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-[rgba(47,123,255,0.45)] bg-black/25 px-3 py-2 text-xs leading-snug">
          <Info className="mt-0.5 size-4 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />
          <span>
            <b>Rebote:</b> registra o bloqueio e abre automaticamente um novo registro de ataque, mantendo o histórico
            da ação anterior.
          </span>
        </p>
      </section>
    </div>
  )
}

function ZoneButton({
  label,
  selected,
  onClick,
  ariaLabel,
}: {
  label: string
  selected: boolean
  onClick: () => void
  ariaLabel: string
}) {
  return (
    <button type="button" className="atk-zone" aria-pressed={selected} aria-label={ariaLabel} onClick={onClick}>
      {label}
    </button>
  )
}
