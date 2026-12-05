"use client"

import { Trash2 } from "lucide-react"
import type { ObserveMatch } from "@/lib/observe-volleyball/data"

type Props = { matches: ObserveMatch[] | undefined; deletingId: string; onOpen: (match: ObserveMatch) => void; onDelete: (match: ObserveMatch) => void }

export function SavedMatches({ matches, deletingId, onOpen, onDelete }: Props) {
  return <section className="panel p-5" aria-labelledby="obs-saved-title">
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h3 id="obs-saved-title" className="text-lg font-bold">Partidas salvas</h3>
      {matches && matches.length > 0 && <span className="muted text-xs">{matches.length} {matches.length === 1 ? "partida" : "partidas"}</span>}
    </div>
    {!matches ? <p className="muted text-sm">Carregando partidas...</p> : matches.length === 0 ? <p className="muted text-sm">Nenhuma partida salva ainda. Crie uma abaixo ou faça um teste e salve depois.</p> : <ul className="flex flex-col gap-2">
      {matches.map(m => <li key={m.id} className="flex items-stretch gap-2">
        <button type="button" className="button flex min-w-0 flex-1 items-center justify-between gap-3 text-left" onClick={() => onOpen(m)}>
          <span className="min-w-0">{m.team_a_name} × {m.team_b_name}<span className="muted block text-xs font-normal">{new Date(m.created_at).toLocaleDateString("pt-BR")} · {m.finished_at ? "Finalizada" : "Em andamento"}</span></span>
          <span aria-hidden="true">→</span>
        </button>
        <button type="button" className="button" aria-label={`Excluir a partida ${m.team_a_name} × ${m.team_b_name}`} title="Excluir partida" disabled={deletingId === m.id} onClick={() => onDelete(m)}><Trash2 size={16} aria-hidden="true" /></button>
      </li>)}
    </ul>}
  </section>
}
