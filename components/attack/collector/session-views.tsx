"use client"

import { useState } from "react"
import { Button } from "@/components/attack/ui/button"
import { Check, X, ArrowLeft } from "lucide-react"
import {
  type Team,
  type SetPosition,
  type AttackType,
  type Play,
  type Session,
  type Setters,
  type TeamNames,
  setPositions,
  attackTypes,
  specialAttackTypes,
  attackTypeLabels,
  attackLineColors,
  getStats,
  getStatsBySetter,
  getSetterName,
  getAttackLinesWithOrigin,
  getAttackLegend,
  getAttackByPosition,
} from "@/lib/attack/volley-stats"
import { buildAttackReportHTML } from "@/lib/attack/export-pdf"
import { ExportPdfMenu } from "@/components/attack/export-pdf-menu"
import { SetterComparisonChart } from "@/components/attack/distribution-charts"
import { AttackCourt } from "@/components/attack/attack-court"

export function HistoryView({
  sessions,
  onView,
  onExport,
  onDelete,
  onBack,
}: {
  sessions: Session[]
  onView: (s: Session) => void
  onExport: (s: Session, teams: Team[]) => void
  onDelete: (id: number) => void
  onBack: () => void
}) {
  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-800">Histórico de Leituras</h2>
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-1" />
            Voltar ao Coletor
          </Button>
        </div>
        {sessions.length === 0 ? (
          <p className="text-slate-500 text-center py-8">Nenhuma sessão salva</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex items-center justify-between p-3 bg-slate-50 rounded border hover:border-blue-300"
              >
                <div>
                  <h3 className="font-semibold text-slate-800">{session.name}</h3>
                  <p className="text-sm text-slate-500">
                    {new Date(session.date).toLocaleString("pt-BR")} • {session.plays.length} jogadas
                  </p>
                </div>
                <div className="flex gap-2">
                  <button className="px-3 py-1 text-sm rounded bg-blue-600 text-white" onClick={() => onView(session)}>
                    Ver
                  </button>
                  <ExportPdfMenu
                    teamNames={session.teamNames}
                    onExport={(teams) => onExport(session, teams)}
                  />
                  <button
                    className="px-3 py-1 text-sm rounded bg-red-500 text-white"
                    onClick={() => onDelete(session.id)}
                  >
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function SessionStatsView({
  session,
  onExport,
  onBack,
}: {
  session: Session
  onExport: (s: Session, teams: Team[]) => void
  onBack: () => void
}) {
  // Renderiza EXATAMENTE o mesmo conteúdo do PDF oficial (documento salvo).
  const report = buildAttackReportHTML({
    currentSessionPlays: session.plays,
    teamNames: session.teamNames,
    settersA: session.settersA,
    settersB: session.settersB,
    session,
  })

  return (
    <div className="max-w-6xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm mb-4">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">{session.name}</h2>
            <p className="text-sm text-slate-500">
              {new Date(session.date).toLocaleString("pt-BR")} • {session.plays.length} jogadas
            </p>
          </div>
          <div className="flex gap-2">
            <ExportPdfMenu teamNames={session.teamNames} onExport={(teams) => onExport(session, teams)} />
            <Button variant="outline" size="sm" onClick={onBack}>
              Voltar
            </Button>
          </div>
        </div>

        {report.isEmpty ? (
          <p className="text-slate-500 text-center py-8">Nenhuma jogada registrada nesta sessão.</p>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 overflow-x-auto">
            <div dangerouslySetInnerHTML={{ __html: report.html }} />
          </div>
        )}
      </div>
    </div>
  )
}

export function TeamStatsView({
  team,
  currentSessionPlays,
  teamNames,
  settersA,
  settersB,
}: {
  team: Team
  currentSessionPlays: Play[]
  teamNames: TeamNames
  settersA: Setters
  settersB: Setters
}) {
  const teamPlays = currentSessionPlays.filter((p) => p.team === team && p.status === "levantamento")
  const teamStats = getStats(teamPlays)
  const statsL1 = getStatsBySetter(teamPlays, 1)
  const statsL2 = getStatsBySetter(teamPlays, 2)
  const hasL1 = statsL1.totals[team] > 0
  const hasL2 = statsL2.totals[team] > 0

  // Filtro do gráfico de direções: "todos" (visão geral sobreposta) ou por local de ataque.
  const attackByPosition = getAttackByPosition(teamPlays, team)
  const [courtFilter, setCourtFilter] = useState<SetPosition | "todos">("todos")
  const activeGroup = attackByPosition.find((g) => g.position === courtFilter)
  const courtLines =
    courtFilter === "todos" ? getAttackLinesWithOrigin(teamPlays, team) : (activeGroup?.lines ?? [])
  const courtLegend =
    courtFilter === "todos"
      ? getAttackLegend(teamPlays, team)
      : (activeGroup?.lines ?? []).map((l) => ({
          attackType: l.attackType,
          count: l.count,
          percentage: l.percentage,
        }))

  const resultCards = [
    {
      key: "ponto" as const,
      label: "Pontos",
      symbol: <Check className="w-4 h-4 text-white" />,
      card: "bg-green-50 border-green-200",
      circle: "bg-green-600",
      value: "text-green-700",
      labelColor: "text-green-600",
      pctColor: "text-green-500",
    },
    {
      key: "certo" as const,
      label: "Certos",
      symbol: <span className="text-white font-bold text-sm">~</span>,
      card: "bg-blue-50 border-blue-200",
      circle: "bg-blue-600",
      value: "text-blue-700",
      labelColor: "text-blue-600",
      pctColor: "text-blue-500",
    },
    {
      key: "erro" as const,
      label: "Erros",
      symbol: <X className="w-4 h-4 text-white" />,
      card: "bg-red-50 border-red-200",
      circle: "bg-red-500",
      value: "text-red-700",
      labelColor: "text-red-600",
      pctColor: "text-red-500",
    },
    {
      key: "bloqueado" as const,
      label: "Bloqueados",
      symbol: <span className="text-white font-bold text-sm">#</span>,
      card: "bg-orange-50 border-orange-200",
      circle: "bg-orange-500",
      value: "text-orange-700",
      labelColor: "text-orange-600",
      pctColor: "text-orange-500",
    },
  ]

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${team === "A" ? "bg-blue-600" : "bg-red-500"}`}
          >
            {team}
          </div>
          <h2 className="text-lg font-bold text-slate-800">{teamNames[team]}</h2>
        </div>
        <span className="px-3 py-1 bg-slate-100 rounded-full text-sm font-medium text-slate-700">
          {teamStats.totals[team]} jogadas
        </span>
      </div>

      {teamStats.totals[team] === 0 ? (
        <p className="text-slate-500 text-center py-8">Nenhuma jogada registrada para esta equipe</p>
      ) : (
        <>
          {(hasL1 || hasL2) && (
            <div className="mb-4 p-3 bg-slate-50 rounded-lg">
              <h4 className="text-sm font-medium text-slate-600 mb-2">Estatísticas por Levantador</h4>
              <div className="grid grid-cols-2 gap-3">
                {hasL1 && (
                  <div className="p-3 bg-white rounded border border-slate-200">
                    <div className="font-medium text-slate-800">{getSetterName(team, 1, settersA, settersB)}</div>
                    <div className={`text-2xl font-bold ${team === "A" ? "text-blue-600" : "text-red-500"}`}>
                      {statsL1.totals[team]}
                    </div>
                    <div className="text-xs text-slate-500">jogadas</div>
                  </div>
                )}
                {hasL2 && (
                  <div className="p-3 bg-white rounded border border-slate-200">
                    <div className="font-medium text-slate-800">{getSetterName(team, 2, settersA, settersB)}</div>
                    <div className={`text-2xl font-bold ${team === "A" ? "text-blue-600" : "text-red-500"}`}>
                      {statsL2.totals[team]}
                    </div>
                    <div className="text-xs text-slate-500">jogadas</div>
                  </div>
                )}
              </div>

              {hasL1 && hasL2 && (
                <div className="mt-3 pt-3 border-t border-slate-200">
                  <h5 className="text-xs font-medium text-slate-500 mb-2">Comparativo de Distribuição</h5>
                  <SetterComparisonChart
                    l1Name={getSetterName(team, 1, settersA, settersB)}
                    l2Name={getSetterName(team, 2, settersA, settersB)}
                    l1Positions={statsL1.positions[team] ?? {}}
                    l2Positions={statsL2.positions[team] ?? {}}
                    l1Total={statsL1.totals[team]}
                    l2Total={statsL2.totals[team]}
                  />
                </div>
              )}
            </div>
          )}

          {/* Quadra */}
          <div className="mb-6">
            <h3 className="font-semibold text-slate-700 mb-1">Quadra - Direções de Ataque</h3>
            <p className="text-xs text-slate-400 mb-3">
              {courtFilter === "todos"
                ? "Todas as direções sobrepostas. Filtre por local para leitura individual."
                : `Direções dos ataques originados na ${activeGroup?.label ?? ""} (${activeGroup?.description ?? ""}).`}
            </p>

            {/* Filtro por local de ataque */}
            {attackByPosition.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 mb-4">
                <button
                  onClick={() => setCourtFilter("todos")}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${courtFilter === "todos" ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-orange-50"}`}
                >
                  Ver todos
                </button>
                {attackByPosition.map((g) => (
                  <button
                    key={g.position}
                    onClick={() => setCourtFilter(g.position)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${courtFilter === g.position ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-orange-50"}`}
                  >
                    {g.label} <span className="opacity-70">({g.total})</span>
                  </button>
                ))}
              </div>
            )}

            <AttackCourt lines={courtLines} />

            <div className="flex flex-wrap justify-center gap-2 mt-3">
              {courtLegend.map((item) => (
                <div key={item.attackType} className="flex items-center gap-1 text-xs bg-slate-100 px-2 py-1 rounded">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: attackLineColors[item.attackType as AttackType] }}
                  />
                  <span className="text-slate-600">
                    {attackTypeLabels[item.attackType as AttackType] || item.attackType}:
                  </span>
                  <span className="font-semibold">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 mb-6">
            {resultCards.map((card) => {
              const value = teamStats.results[team][card.key]
              const pct = teamStats.totals[team] > 0 ? ((value / teamStats.totals[team]) * 100).toFixed(0) : 0
              return (
                <div key={card.key} className={`${card.card} border rounded-lg p-3 text-center`}>
                  <div className={`w-8 h-8 rounded-full ${card.circle} flex items-center justify-center mx-auto mb-1`}>
                    {card.symbol}
                  </div>
                  <p className={`text-2xl font-bold ${card.value}`}>{value}</p>
                  <p className={`text-xs ${card.labelColor}`}>{card.label}</p>
                  <p className={`text-xs ${card.pctColor} mt-1`}>{pct}%</p>
                </div>
              )
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-white border border-orange-100 rounded-lg p-4">
              <h3 className="font-semibold text-slate-700 mb-4">Distribuição de Levantamentos</h3>
              <div className="space-y-3">
                {setPositions.map((pos) => {
                  const count = teamStats.positions[team]?.[pos.value] || 0
                  const pct = teamStats.totals[team] > 0 ? (count / teamStats.totals[team]) * 100 : 0
                  const barColor = team === "A" ? "bg-blue-600" : "bg-red-500"
                  const boxColor = team === "A" ? "bg-blue-600" : "bg-red-500"
                  return (
                    <div key={pos.value} className="flex items-center gap-3">
                      <div className={`w-12 ${boxColor} text-white p-2 rounded font-bold text-center text-sm`}>
                        {count}
                      </div>
                      <div className="flex-1">
                        <div className="bg-orange-100 rounded-full p-1 flex items-center">
                          <div
                            className={`${barColor} rounded-full p-2 transition-all duration-500`}
                            style={{ width: `${pct}%`, minWidth: count > 0 ? "0.5rem" : "0" }}
                          />
                          <span className="text-slate-700 text-sm font-bold mx-2 whitespace-nowrap">{pos.label}</span>
                        </div>
                      </div>
                      <div className="w-12 text-right text-sm font-bold text-slate-600">{pct.toFixed(0)}%</div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="bg-gradient-to-br from-orange-50 via-amber-50 to-white border border-orange-100 rounded-lg p-4">
              <h3 className="font-semibold text-slate-700 mb-4">Tipos de Ataque</h3>
              <div className="space-y-3">
                {[...attackTypes, ...specialAttackTypes]
                  .filter((a) => a.value !== "bloqueado")
                  .map((att) => {
                    const count = teamStats.attacks[team]?.[att.value] || 0
                    const pct = teamStats.totals[team] > 0 ? (count / teamStats.totals[team]) * 100 : 0
                    return (
                      <div key={att.value} className="flex items-center gap-3">
                        <div
                          className="w-12 text-white p-2 rounded font-bold text-center text-sm"
                          style={{ backgroundColor: attackLineColors[att.value] }}
                        >
                          {count}
                        </div>
                        <div className="flex-1">
                          <div className="bg-orange-100 rounded-full p-1 flex items-center">
                            <div
                              className="rounded-full p-2 transition-all duration-500"
                              style={{
                                width: `${pct}%`,
                                minWidth: count > 0 ? "0.5rem" : "0",
                                backgroundColor: attackLineColors[att.value],
                              }}
                            />
                            <span className="text-slate-700 text-sm font-bold mx-2 whitespace-nowrap">{att.label}</span>
                          </div>
                        </div>
                        <div className="w-12 text-right text-sm font-bold text-slate-600">{pct.toFixed(0)}%</div>
                      </div>
                    )
                  })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
