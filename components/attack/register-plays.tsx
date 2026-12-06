"use client"

import { useState, useEffect } from "react"
import { Check, History, Undo2, User, Users } from "lucide-react"
import {
  type Team,
  type AttackOrigin,
  type NoSetReason,
  type Play,
  type Session,
  type Setters,
  type TeamNames,
  classifyAttack,
  getSetScore,
  playSet,
} from "@/lib/attack/volley-stats"
import { exportToPDF } from "@/lib/attack/export-pdf"
import { LastPlaysPanel } from "@/components/attack/last-plays-panel"
import { HistoryView, SessionStatsView } from "@/components/attack/collector/session-views"
import { TeamAnalysis } from "@/components/attack/collector/team-analysis"
import {
  BackButton,
  CollectorHeader,
  Scoreboard,
  StepTitle,
  TeamChip,
  type MenuAction,
} from "@/components/attack/collector/collector-chrome"
import { LiftQuestion, TeamSelect, type LiftChoice } from "@/components/attack/collector/lift-steps"
import { AttackRegistration, type AttackResult } from "@/components/attack/collector/attack-registration"
import { Target, Volleyball } from "lucide-react"
import "@/components/attack/collector/collector.css"

const today = () => new Date().toLocaleDateString("pt-BR")

type MainTab = "collector" | "teamA" | "teamB"

export default function RegisterPlays({ onBack }: { onBack?: () => void }) {
  const [settersA, setSettersA] = useState<Setters>({ setter1: "", setter2: "", active: 1 })
  const [settersB, setSettersB] = useState<Setters>({ setter1: "", setter2: "", active: 1 })
  const [showSetterConfig, setShowSetterConfig] = useState(false)
  const [teamNames, setTeamNames] = useState<TeamNames>({ A: "Equipe A", B: "Equipe B" })
  const [showTeamNameConfig, setShowTeamNameConfig] = useState(false)

  const [currentPhase, setCurrentPhase] = useState(0)
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)
  const [liftChoice, setLiftChoice] = useState<LiftChoice | null>(null)
  const [origin, setOrigin] = useState<AttackOrigin | null>(null)
  const [destination, setDestination] = useState<number | null>(null)
  const [attackResult, setAttackResult] = useState<AttackResult | null>(null)
  const [reboundNotice, setReboundNotice] = useState(false)
  const [currentSet, setCurrentSet] = useState(1)

  const [currentSessionPlays, setCurrentSessionPlays] = useState<Play[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [viewMode, setViewMode] = useState<"collector" | "history">("collector")
  const [selectedSessionForStats, setSelectedSessionForStats] = useState<Session | null>(null)
  const [mainTab, setMainTab] = useState<MainTab>("collector")
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem("volleystats_current")
    if (saved) setCurrentSessionPlays(JSON.parse(saved))
    const savedSessions = localStorage.getItem("volleystats_sessions")
    if (savedSessions) setSessions(JSON.parse(savedSessions))
    const savedTeamNames = localStorage.getItem("volleystats_teamnames")
    if (savedTeamNames) setTeamNames(JSON.parse(savedTeamNames))
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    localStorage.setItem("volleystats_current", JSON.stringify(currentSessionPlays))
    localStorage.setItem("volleystats_teamnames", JSON.stringify(teamNames))
  }, [currentSessionPlays, teamNames, loaded])

  const getActiveSetter = (team: Team) => (team === "A" ? settersA.active : settersB.active)

  function clearAttackFields() {
    setOrigin(null)
    setDestination(null)
    setAttackResult(null)
  }

  function resetCollector() {
    setCurrentPhase(0)
    setSelectedTeam(null)
    setLiftChoice(null)
    setReboundNotice(false)
    clearAttackFields()
  }

  function addPlay(play: Omit<Play, "id" | "timestamp" | "set" | "setter">, team: Team) {
    const full: Play = {
      ...play,
      id: Date.now(),
      timestamp: new Date(),
      set: currentSet,
      setter: getActiveSetter(team),
    }
    setCurrentSessionPlays((prev) => [full, ...prev])
  }

  function selectTeam(team: Team) {
    setSelectedTeam(team)
    setLiftChoice(null)
    setCurrentPhase(1)
  }

  function registerLift() {
    if (!selectedTeam || !liftChoice) return
    if (liftChoice === "sim") {
      clearAttackFields()
      setCurrentPhase(2)
      return
    }
    const reason: NoSetReason = liftChoice
    addPlay({ team: selectedTeam, status: "sem_sequencia", noSetReason: reason }, selectedTeam)
    resetCollector()
  }

  function registerAttack() {
    if (!selectedTeam || !origin || !destination || !attackResult) return
    const classification = classifyAttack(origin, destination)
    const base = {
      team: selectedTeam,
      status: "levantamento" as const,
      position: classification.position,
      origin,
      destination,
      direction: classification.label,
    }
    if (attackResult === "bloqueado") {
      addPlay({ ...base, attackType: "bloqueado" }, selectedTeam)
    } else if (attackResult === "rebote") {
      addPlay({ ...base, attackType: classification.attackType, result: "certo", rebound: true }, selectedTeam)
      clearAttackFields()
      setReboundNotice(true)
      return
    } else {
      addPlay({ ...base, attackType: classification.attackType, result: attackResult }, selectedTeam)
    }
    resetCollector()
  }

  function finalizeSession() {
    if (currentSessionPlays.length === 0) {
      alert("Nenhuma jogada registrada!")
      return
    }
    const sessionName = prompt("Nome da sessão:", `${teamNames.A} x ${teamNames.B} - ${today()}`)
    if (!sessionName) return

    const newSession: Session = {
      id: Date.now(),
      name: sessionName,
      plays: [...currentSessionPlays],
      date: new Date(),
      teamNames: { ...teamNames },
      settersA: { ...settersA },
      settersB: { ...settersB },
    }
    const updated = [newSession, ...sessions]
    setSessions(updated)
    localStorage.setItem("volleystats_sessions", JSON.stringify(updated))

    setCurrentSessionPlays([])
    setSettersA({ setter1: "", setter2: "", active: 1 })
    setSettersB({ setter1: "", setter2: "", active: 1 })
    setTeamNames({ A: "Equipe A", B: "Equipe B" })
    setCurrentSet(1)
    resetCollector()
    localStorage.removeItem("volleystats_current")
    alert("Sessão salva! Nova leitura iniciada.")
  }

  function deleteSession(id: number) {
    if (!confirm("Excluir esta sessão?")) return
    const updated = sessions.filter((s) => s.id !== id)
    setSessions(updated)
    localStorage.setItem("volleystats_sessions", JSON.stringify(updated))
  }

  function undoLastPlay() {
    if (currentSessionPlays.length === 0) return
    setCurrentSessionPlays((prev) => prev.slice(1))
    setReboundNotice(false)
  }

  function openHistory() {
    setViewMode("history")
    setMainTab("collector")
  }

  function goBack() {
    if (selectedSessionForStats) {
      setSelectedSessionForStats(null)
      setViewMode("history")
    } else if (viewMode === "history" || mainTab !== "collector") {
      setViewMode("collector")
      setMainTab("collector")
    } else if (currentPhase === 2) {
      clearAttackFields()
      setReboundNotice(false)
      setCurrentPhase(1)
    } else if (currentPhase === 1) {
      resetCollector()
    } else {
      onBack?.()
    }
  }

  const hasPlays = currentSessionPlays.length > 0
  const inCollector = viewMode === "collector" && !selectedSessionForStats && mainTab === "collector"
  const score = getSetScore(currentSessionPlays, currentSet)

  const menuActions: MenuAction[] = [
    { label: "Equipes", icon: <Users className="size-4" aria-hidden="true" />, onClick: () => setShowTeamNameConfig((v) => !v) },
    { label: "Levantadores", icon: <User className="size-4" aria-hidden="true" />, onClick: () => setShowSetterConfig((v) => !v) },
    { label: "Finalizar Leitura", icon: <Check className="size-4" aria-hidden="true" />, onClick: finalizeSession },
    { label: `Histórico (${sessions.length})`, icon: <History className="size-4" aria-hidden="true" />, onClick: openHistory },
    ...(hasPlays
      ? [{ label: "Desfazer última jogada", icon: <Undo2 className="size-4" aria-hidden="true" />, onClick: undoLastPlay, tone: "danger" as const }]
      : []),
  ]

  const tabs: { id: MainTab; label: string }[] = [
    { id: "collector", label: "Coletor" },
    { id: "teamA", label: teamNames.A },
    { id: "teamB", label: teamNames.B },
  ]

  const canRegisterAttack = Boolean(origin && destination && attackResult)

  return (
    <div className="atk">
      <div
        className={`mx-auto flex flex-col gap-4 px-4 pb-24 pt-4 ${
          mainTab !== "collector" && viewMode === "collector" && !selectedSessionForStats ? "max-w-5xl" : "max-w-3xl"
        }`}
      >
        <CollectorHeader actions={menuActions} />

        <div>
          <BackButton onClick={goBack} />
        </div>

        {inCollector && currentPhase === 0 && (
          <>
            <StepTitle>Análise de Voleibol</StepTitle>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="atk-pill" onClick={() => setShowTeamNameConfig((v) => !v)}>
                <Users className="size-4" aria-hidden="true" />
                Equipes
              </button>
              <button type="button" className="atk-pill" onClick={() => setShowSetterConfig((v) => !v)}>
                <User className="size-4" aria-hidden="true" />
                Levantadores
              </button>
              <button type="button" className="atk-pill atk-pill--orange" onClick={finalizeSession}>
                <Check className="size-4" aria-hidden="true" />
                Finalizar Leitura
              </button>
              <button type="button" className="atk-pill" onClick={openHistory}>
                <History className="size-4" aria-hidden="true" />
                Histórico ({sessions.length})
              </button>
              {hasPlays && (
                <button type="button" className="atk-pill atk-pill--danger" onClick={undoLastPlay}>
                  <Undo2 className="size-4" aria-hidden="true" />
                  Desfazer
                </button>
              )}
            </div>
          </>
        )}

        {showTeamNameConfig && (
          <section className="atk-panel p-4">
            <h3 className="mb-3 font-bold">Nomes das Equipes</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(["A", "B"] as Team[]).map((team) => (
                <label key={team} className="flex items-center gap-2">
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${
                      team === "A" ? "bg-[#2f7bff]" : "bg-[#ff8a00]"
                    }`}
                  >
                    {team}
                  </span>
                  <span className="sr-only">Nome da Equipe {team}</span>
                  <input
                    type="text"
                    placeholder={`Nome da Equipe ${team}`}
                    value={teamNames[team]}
                    onChange={(e) => setTeamNames((t) => ({ ...t, [team]: e.target.value }))}
                    className="atk-input"
                  />
                </label>
              ))}
            </div>
          </section>
        )}

        {showSetterConfig && (
          <section className="atk-panel p-4">
            <h3 className="mb-3 font-bold">Configurar Levantadores</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(["A", "B"] as Team[]).map((team) => {
                const setters = team === "A" ? settersA : settersB
                const update = team === "A" ? setSettersA : setSettersB
                return (
                  <div key={team} className="rounded-xl border border-[rgba(47,123,255,0.4)] p-3">
                    <h4 className="mb-2 font-semibold">{teamNames[team]}</h4>
                    <div className="flex flex-col gap-2">
                      {[1, 2].map((num) => (
                        <div key={num} className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label={`Levantador ${num} da ${teamNames[team]}`}
                            placeholder={`Levantador ${num} (nome/número)`}
                            value={num === 1 ? setters.setter1 : setters.setter2}
                            onChange={(e) => update((s) => ({ ...s, [num === 1 ? "setter1" : "setter2"]: e.target.value }))}
                            className="atk-input"
                          />
                          <button
                            type="button"
                            className={`atk-pill shrink-0 ${setters.active === num ? "atk-pill--orange" : ""}`}
                            aria-pressed={setters.active === num}
                            onClick={() => update((s) => ({ ...s, active: num }))}
                          >
                            Em quadra
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-[var(--atk-muted)]">
              Clique em &quot;Em quadra&quot; para indicar qual levantador está jogando. As jogadas serão registradas
              para o levantador ativo.
            </p>
          </section>
        )}

        {viewMode === "collector" && !selectedSessionForStats && currentPhase === 0 && (
          <div role="tablist" aria-label="Seções" className="atk-panel flex overflow-hidden px-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mainTab === tab.id}
                className="atk-tab truncate"
                onClick={() => {
                  setMainTab(tab.id)
                  setViewMode("collector")
                  setSelectedSessionForStats(null)
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {viewMode === "history" && !selectedSessionForStats ? (
          <div className="rounded-2xl bg-white p-1 text-slate-900">
            <HistoryView
              sessions={sessions}
              onView={(s) => {
                setSelectedSessionForStats(s)
                setMainTab("collector")
              }}
              onExport={(s, teams) => exportToPDF(currentSessionPlays, teamNames, settersA, settersB, s, teams)}
              onDelete={deleteSession}
              onBack={() => {
                setViewMode("collector")
                setMainTab("collector")
              }}
            />
          </div>
        ) : selectedSessionForStats ? (
          <div className="rounded-2xl bg-white p-1 text-slate-900">
            <SessionStatsView
              session={selectedSessionForStats}
              onExport={(s, teams) => exportToPDF(currentSessionPlays, teamNames, settersA, settersB, s, teams)}
              onBack={() => {
                setSelectedSessionForStats(null)
                setViewMode("history")
              }}
            />
          </div>
        ) : mainTab === "collector" ? (
          <>
            {currentPhase > 0 && selectedTeam && (
              <>
                {currentPhase === 1 ? (
                  <StepTitle
                    icon={<Volleyball className="size-10 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />}
                    right={<TeamChip team={selectedTeam} teamNames={teamNames} onChange={setSelectedTeam} />}
                  >
                    Houve Levantamento?
                  </StepTitle>
                ) : (
                  <StepTitle
                    icon={<Target className="size-9 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />}
                    right={<TeamChip team={selectedTeam} teamNames={teamNames} />}
                  >
                    Registro do Ataque
                  </StepTitle>
                )}

                {currentPhase === 1 && <LiftQuestion choice={liftChoice} onChoose={setLiftChoice} />}

                {currentPhase === 2 && (
                  <>
                    {reboundNotice && (
                      <p
                        role="status"
                        className="rounded-xl border border-teal-300/60 bg-teal-500/15 px-3 py-2 text-sm font-semibold text-teal-100"
                      >
                        Rebote registrado. Registre agora o novo ataque de {teamNames[selectedTeam]}.
                      </p>
                    )}
                    <AttackRegistration
                      origin={origin}
                      destination={destination}
                      result={attackResult}
                      onOrigin={setOrigin}
                      onDestination={setDestination}
                      onResult={setAttackResult}
                    />
                  </>
                )}

                <div className="grid grid-cols-[1fr_auto] gap-3 sm:grid-cols-[2fr_1fr]">
                  <button
                    type="button"
                    className="atk-cta"
                    disabled={currentPhase === 1 ? !liftChoice : !canRegisterAttack}
                    onClick={currentPhase === 1 ? registerLift : registerAttack}
                  >
                    <Check className="size-6 stroke-[3]" aria-hidden="true" />
                    Registrar Ação
                  </button>
                  <button type="button" className="atk-ghost px-4" disabled={!hasPlays} onClick={undoLastPlay}>
                    <Undo2 className="size-5" aria-hidden="true" />
                    Desfazer
                  </button>
                </div>
              </>
            )}

            {currentPhase === 0 && <TeamSelect teamNames={teamNames} onSelect={selectTeam} />}

            <LastPlaysPanel
              plays={currentSessionPlays}
              teamNames={teamNames}
              setNumber={currentSet}
              variant={currentPhase === 0 ? "legend" : "scores"}
            />

            {currentPhase === 0 && (
              <Scoreboard teamNames={teamNames} score={score} setNumber={currentSet} onSetChange={setCurrentSet} />
            )}

            {currentSessionPlays.some((p) => playSet(p) !== currentSet) && (
              <p className="text-center text-xs text-[var(--atk-muted)]">
                O placar e o gráfico mostram apenas o set {currentSet}. Use as setas do placar para trocar de set.
              </p>
            )}
          </>
        ) : (
          <TeamAnalysis
            key={mainTab}
            team={mainTab === "teamA" ? "A" : "B"}
            onTeamChange={(team) => setMainTab(team === "A" ? "teamA" : "teamB")}
            plays={currentSessionPlays}
            teamNames={teamNames}
            settersA={settersA}
            settersB={settersB}
          />
        )}
      </div>
    </div>
  )
}
