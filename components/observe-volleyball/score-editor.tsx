"use client"

import { useState } from "react"
import type { Side } from "@/lib/observe-volleyball/data"

type Props = {
  teamAName: string
  teamBName: string
  setNumber: number
  current: Record<Side, number>
  adjusted: boolean
  busy: boolean
  onSave: (score: Record<Side, number>) => void
  onReset: () => void
  onCancel: () => void
}

const clamp = (value: string) => Math.min(99, Math.max(0, Math.round(Number(value)) || 0))

export function ScoreEditor({ teamAName, teamBName, setNumber, current, adjusted, busy, onSave, onReset, onCancel }: Props) {
  const [a, setA] = useState(String(current.A))
  const [b, setB] = useState(String(current.B))
  return (
    <section aria-label={`Editar placar do set ${setNumber}`} className="panel flex flex-col gap-3 p-4">
      <div>
        <h3 className="text-lg font-bold">Editar placar do set {setNumber}</h3>
        <p className="muted text-sm leading-6">Corrige apenas o placar exibido. Os registros e as estatísticas dos atletas não são alterados.</p>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-sm font-bold">
          {teamAName}
          <input type="number" inputMode="numeric" min={0} max={99} className="field w-28" value={a} onChange={e => setA(e.target.value)} />
        </label>
        <span aria-hidden="true" className="pb-3 font-black">×</span>
        <label className="flex flex-col gap-1 text-sm font-bold">
          {teamBName}
          <input type="number" inputMode="numeric" min={0} max={99} className="field w-28" value={b} onChange={e => setB(e.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button primary text-sm" disabled={busy} onClick={() => onSave({ A: clamp(a), B: clamp(b) })}>Salvar placar</button>
        {adjusted && <button type="button" className="button text-sm" disabled={busy} onClick={onReset}>Voltar ao cálculo automático</button>}
        <button type="button" className="button text-sm" disabled={busy} onClick={onCancel}>Cancelar</button>
      </div>
    </section>
  )
}
