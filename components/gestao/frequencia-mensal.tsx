"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { competenciaLabel } from "@/lib/gestao/format"
import { ChevronDown, ChevronUp, Loader2, RotateCcw, Trash2, Users2 } from "lucide-react"
import {
  apagarPresencasAtletaMes,
  apagarPresencasTurmaMes,
  reiniciarFrequenciaMes,
  reiniciarFrequenciaTotal,
} from "@/app/gestao/actions/frequencia"

type AtletaFreq = { atletaId: number; atletaNome: string; total: number; presentes: number; percentual: number }
type TurmaFreq = {
  turmaId: number
  turmaNome: string
  total: number
  presentes: number
  faltas: number
  percentual: number
  atletas: AtletaFreq[]
  evolucao: { competencia: string; percentual: number }[]
}

function cor(p: number) {
  if (p >= 80) return "var(--success)"
  if (p >= 60) return "var(--warning)"
  return "var(--destructive)"
}

export function FrequenciaMensal({
  dados,
  competencia,
  competencias,
}: {
  dados: TurmaFreq[]
  competencia: string
  competencias: string[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [aberta, setAberta] = useState<number | null>(null)
  const [pending, startTransition] = useTransition()
  const [aviso, setAviso] = useState<string | null>(null)

  function executar(mensagem: string, acao: () => Promise<{ ok: boolean; apagadas?: number; error?: string }>) {
    if (!window.confirm(mensagem)) return
    setAviso(null)
    startTransition(async () => {
      const res = await acao()
      if (res.ok) {
        setAviso(`${res.apagadas ?? 0} registro(s) apagado(s).`)
        router.refresh()
      } else {
        setAviso(res.error ?? "Não foi possível apagar os registros.")
      }
    })
  }

  const mesLabel = competenciaLabel(competencia)

  function mudarMes(comp: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("mes", comp)
    router.push(`/gestao/frequencia?${params.toString()}`)
  }

  // Garante que a competência selecionada apareça na lista mesmo sem presenças
  const opcoes = Array.from(new Set([competencia, ...competencias]))

  const comDados = dados.some((t) => t.total > 0)

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Relatório Mensal por Turma</h2>
          <p className="text-sm text-muted-foreground">Presenças e faltas de cada turma no mês selecionado</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending || !comDados}
          onClick={() =>
            executar(
              `Reiniciar a frequência de ${mesLabel}? Todos os registros de presença do mês serão apagados e isso não pode ser desfeito.`,
              () => reiniciarFrequenciaMes(competencia),
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-sm font-medium text-foreground transition-colors hover:border-destructive hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
          Reiniciar mês
        </button>
        <button
          type="button"
          disabled={pending || competencias.length === 0}
          onClick={() =>
            executar(
              "Apagar TODA a frequência de todos os meses e turmas? Esta ação não pode ser desfeita.",
              () => reiniciarFrequenciaTotal(),
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
          Apagar tudo
        </button>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Mês:</span>
          <select
            value={competencia}
            onChange={(e) => mudarMes(e.target.value)}
            className="rounded-lg border border-border bg-secondary/60 px-3 py-2 text-sm font-medium text-foreground focus:border-primary focus:outline-none"
          >
            {opcoes.map((c) => (
              <option key={c} value={c}>
                {competenciaLabel(c)}
              </option>
            ))}
          </select>
        </label>
        </div>
      </div>

      {aviso && (
        <p role="status" className="mb-3 rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">
          {aviso}
        </p>
      )}

      {!comDados ? (
        <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          Nenhuma presença registrada em {competenciaLabel(competencia)}.
        </div>
      ) : (
        <div className="space-y-3">
          {dados.map((t) => {
            const expandida = aberta === t.turmaId
            return (
              <div key={t.turmaId} className="rounded-xl border border-border bg-secondary/30">
                <button
                  type="button"
                  onClick={() => setAberta(expandida ? null : t.turmaId)}
                  className="flex w-full items-center gap-3 p-4 text-left"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Users2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.turmaNome}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.presentes} presenças · {t.faltas} faltas · {t.total} registros
                    </p>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full" style={{ width: `${t.percentual}%`, backgroundColor: cor(t.percentual) }} />
                    </div>
                  </div>
                  <span className="text-lg font-extrabold" style={{ color: cor(t.percentual) }}>
                    {t.percentual}%
                  </span>
                  {expandida ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>

                {expandida && (
                  <div className="border-t border-border px-4 py-3">
                    {t.atletas.length === 0 ? (
                      <p className="py-2 text-sm text-muted-foreground">Sem presenças individuais neste mês.</p>
                    ) : (
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="text-xs uppercase tracking-wide text-muted-foreground">
                            <th className="py-1.5 font-semibold">Atleta</th>
                            <th className="py-1.5 font-semibold">Presenças</th>
                            <th className="py-1.5 font-semibold">Frequência</th>
                            <th className="py-1.5 text-right font-semibold">
                              <span className="sr-only">Ações</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {t.atletas.map((a) => (
                            <tr key={a.atletaId}>
                              <td className="py-1.5 font-medium">{a.atletaNome}</td>
                              <td className="py-1.5 text-muted-foreground">
                                {a.presentes}/{a.total}
                              </td>
                              <td className="py-1.5 font-semibold" style={{ color: cor(a.percentual) }}>
                                {a.percentual}%
                              </td>
                              <td className="py-1.5 text-right">
                                <button
                                  type="button"
                                  disabled={pending}
                                  aria-label={`Apagar presenças de ${a.atletaNome} em ${mesLabel}`}
                                  onClick={() =>
                                    executar(
                                      `Apagar as presenças de ${a.atletaNome} na turma ${t.turmaNome} em ${mesLabel}?`,
                                      () => apagarPresencasAtletaMes(a.atletaId, t.turmaId, competencia),
                                    )
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    <div className="mt-3 flex justify-end border-t border-border pt-3">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          executar(
                            `Apagar todas as presenças da turma ${t.turmaNome} em ${mesLabel}? Isso não pode ser desfeito.`,
                            () => apagarPresencasTurmaMes(t.turmaId, competencia),
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reiniciar turma neste mês
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
