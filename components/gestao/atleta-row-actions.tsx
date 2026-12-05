"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { Pencil, Power, PowerOff, Loader2, Trash2, AlertTriangle, X } from "lucide-react"
import { deleteAtleta, toggleAtletaAtivo } from "@/app/gestao/actions/atletas"

export function AtletaRowActions({ id, ativo, nome }: { id: number; ativo: boolean; nome: string }) {
  const [pending, startTransition] = useTransition()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleDelete() {
    setError(null)
    startTransition(async () => {
      try {
        await deleteAtleta(id)
        setConfirming(false)
      } catch (e: any) {
        setError(e?.message ?? "Não foi possível excluir o atleta.")
      }
    })
  }

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <Link
          href={`/gestao/atletas/${id}/editar`}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          title="Editar"
          aria-label={`Editar ${nome}`}
        >
          <Pencil className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={() => startTransition(() => toggleAtletaAtivo(id, !ativo))}
          disabled={pending}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
          title={ativo ? "Inativar (mantém o histórico)" : "Reativar"}
          aria-label={ativo ? `Inativar ${nome}` : `Reativar ${nome}`}
        >
          {pending && !confirming ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : ativo ? (
            <PowerOff className="h-4 w-4" />
          ) : (
            <Power className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setError(null)
            setConfirming(true)
          }}
          disabled={pending}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive disabled:opacity-50"
          title="Excluir atleta"
          aria-label={`Excluir ${nome}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`del-title-${id}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => !pending && setConfirming(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={pending}
                className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 id={`del-title-${id}`} className="mt-4 text-lg font-bold text-foreground">
              Excluir {nome}?
            </h2>
            <p className="mt-1.5 text-pretty text-sm leading-relaxed text-muted-foreground">
              O atleta será removido da lista de registrados, junto com mensalidades, presenças e vínculos de turma.
              Essa ação não pode ser desfeita. Se quiser apenas pausar, use <strong>Inativar</strong> — o histórico é
              mantido.
            </p>
            {error && (
              <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={pending}
                className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={pending}
                className="flex items-center gap-2 rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Excluir definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
