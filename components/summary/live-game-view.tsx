"use client"

import { useState } from "react"
import {
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Flag,
  LayoutGrid,
  Minus,
  Plus,
  RotateCw,
  Trophy,
  User,
  Users,
} from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/summary/ui/dialog"
import "./live-game.css"

type Player = {
  number: number
  name: string
  isLibero: boolean
  isCaptain: boolean
}

type Team = {
  name: string
  players: Player[]
  formation: (Player | null)[]
  activeLibero: Player | null
  score: number
  serving: boolean
  sets: number
  timeouts: number
}

type TeamId = "A" | "B"

type LiveGameViewProps = {
  teamA: Team
  teamB: Team
  championshipName: string
  currentSet: number
  maxSets: number
  selectedPlayerForSub: { team: TeamId; player: Player } | null
  onPlayerClick: (team: TeamId, player: Player) => void
  onBenchClick: (team: TeamId, player: Player) => void
  onAddPoint: (team: TeamId) => void
  onRemovePoint: (team: TeamId) => void
  onAddTimeout: (team: TeamId) => void
  onAddPenalty: (team: TeamId, type: "yellow" | "red") => void
  onRotate: (team: TeamId) => void
  onShowReport: () => void
  onEndSet: () => void
  onEndGame: () => void
}

// Posições no lado esquerdo (equipe A, olhando para a rede à direita).
// A equipe B é a rotação de 180 graus da A.
const SPOTS_A: Record<number, { x: number; y: number }> = {
  5: { x: 19, y: 17 },
  4: { x: 40, y: 17 },
  6: { x: 19, y: 50 },
  3: { x: 40, y: 50 },
  1: { x: 19, y: 83 },
  2: { x: 40, y: 83 },
}

function spotFor(team: TeamId, position: number) {
  const base = SPOTS_A[position]
  return team === "A" ? base : { x: 100 - base.x, y: 100 - base.y }
}

function CourtSpot({
  team,
  position,
  player,
  selected,
  onClick,
}: {
  team: TeamId
  position: number
  player: Player | null
  selected: boolean
  onClick: () => void
}) {
  const { x, y } = spotFor(team, position)
  const ballClass = ["sg-ball", team === "B" ? "sg-ball--b" : "", player?.isLibero ? "sg-ball--libero" : ""]
    .filter(Boolean)
    .join(" ")

  return (
    <button
      type="button"
      className={`sg-spot ${selected ? "sg-spot--selected" : ""}`}
      style={{ left: `${x}%`, top: `${y}%` }}
      onClick={onClick}
      disabled={!player}
      aria-label={player ? `Posição ${position}: #${player.number} ${player.name}` : `Posição ${position} vazia`}
    >
      {player ? (
        <>
          <span className={ballClass}>
            {player.number}
            {player.isCaptain && <span className="sg-cap">C</span>}
          </span>
          <span className="sg-name">{player.name.split(" ")[0]}</span>
        </>
      ) : (
        <span className="sg-empty">P{position}</span>
      )}
      <span className="sg-pos">P{position}</span>
    </button>
  )
}

function TeamPanel({
  id,
  team,
  armed,
  onBenchClick,
  onAddPoint,
  onRemovePoint,
  onAddTimeout,
  onAddPenalty,
}: {
  id: TeamId
  team: Team
  armed: boolean
  onBenchClick: (team: TeamId, player: Player) => void
  onAddPoint: (team: TeamId) => void
  onRemovePoint: (team: TeamId) => void
  onAddTimeout: (team: TeamId) => void
  onAddPenalty: (team: TeamId, type: "yellow" | "red") => void
}) {
  const bench = team.players.filter((p) => p.name && p.number && !team.formation.includes(p) && !p.isLibero)

  return (
    <section className={`sg-panel ${id === "B" ? "sg-panel--b" : ""}`} aria-label={`Controles de ${team.name}`}>
      <header className="sg-panel-head">
        <Users className="size-8" aria-hidden="true" />
        <div className="sg-panel-name">
          <strong>{team.name}</strong>
          <small>Equipe {id}</small>
        </div>
        {team.serving && <span className="sg-serve">SAQUE</span>}
        <div className="sg-panel-sets">Sets: {team.sets}</div>
      </header>

      <div className="sg-panel-body">
        <div className="sg-col">
          <div className="sg-box">
            <div className="sg-box-title">
              <User className="size-5" aria-hidden="true" />
              Líbero
            </div>
            {team.activeLibero ? (
              <div className="sg-row">
                <b>#{team.activeLibero.number}</b>
                {team.activeLibero.name}
              </div>
            ) : (
              <div className="sg-row sg-row--empty">Sem líbero</div>
            )}
          </div>

          <div className="sg-box">
            <div className="sg-box-title">
              <ArrowRightLeft className="size-5" aria-hidden="true" />
              Substituições
            </div>
            {armed && <p className="sg-hint">Escolha o reserva que vai entrar</p>}
            <div className={`sg-subs ${armed ? "sg-subs--armed" : ""}`}>
              {bench.map((player) => (
                <button
                  key={player.number}
                  type="button"
                  className="sg-row"
                  onClick={() => onBenchClick(id, player)}
                >
                  <b>#{player.number}</b>
                  {player.name}
                </button>
              ))}
              {bench.length === 0 && <div className="sg-row sg-row--empty">Nenhum reserva disponível</div>}
            </div>
          </div>
        </div>

        <div className="sg-col sg-col--controls">
          <div className="sg-score">
            <button type="button" className="sg-step" onClick={() => onRemovePoint(id)} aria-label="Remover ponto">
              <Minus className="size-8" aria-hidden="true" />
            </button>
            <div className="sg-score-box" aria-live="polite" aria-label={`Pontos de ${team.name}`}>
              {team.score}
            </div>
            <button type="button" className="sg-step" onClick={() => onAddPoint(id)} aria-label="Adicionar ponto">
              <Plus className="size-8" aria-hidden="true" />
            </button>
          </div>

          <button type="button" className="sg-timeout" onClick={() => onAddTimeout(id)} disabled={team.timeouts >= 2}>
            <span>
              <Clock className="size-6" aria-hidden="true" />
              Tempo Técnico
            </span>
            <span className="sg-dots" aria-label={`${team.timeouts} de 2 usados`}>
              <i className={team.timeouts >= 1 ? "on" : ""} />
              <i className={team.timeouts >= 2 ? "on" : ""} />
            </span>
          </button>

          <div className="sg-cards">
            <button type="button" className="sg-card-btn" onClick={() => onAddPenalty(id, "yellow")}>
              <i className="y" aria-hidden="true" />
              <div>
                <strong>CA</strong>
                <small>Cartão Amarelo</small>
              </div>
            </button>
            <button type="button" className="sg-card-btn" onClick={() => onAddPenalty(id, "red")}>
              <i className="r" aria-hidden="true" />
              <div>
                <strong>CV</strong>
                <small>Cartão Vermelho</small>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export function LiveGameView({
  teamA,
  teamB,
  championshipName,
  currentSet,
  maxSets,
  selectedPlayerForSub,
  onPlayerClick,
  onBenchClick,
  onAddPoint,
  onRemovePoint,
  onAddTimeout,
  onAddPenalty,
  onRotate,
  onShowReport,
  onEndSet,
  onEndGame,
}: LiveGameViewProps) {
  const [showLineup, setShowLineup] = useState(false)

  const renderLineup = (id: TeamId, team: Team) => (
    <div>
      <h3 style={{ color: id === "A" ? "#6ea8ff" : "#ffa21f" }}>{team.name}</h3>
      <ul>
        {team.formation.map((player, index) => (
          <li key={index}>
            <b>P{index + 1}</b>
            {player ? `#${player.number} ${player.name}${player.isCaptain ? " (C)" : ""}` : "Vazio"}
          </li>
        ))}
        <li>
          <b>L</b>
          {team.activeLibero ? `#${team.activeLibero.number} ${team.activeLibero.name}` : "Sem líbero"}
        </li>
      </ul>
      <button type="button" className="sg-pill" onClick={() => onRotate(id)}>
        <RotateCw className="size-4" aria-hidden="true" />
        Girar equipe
      </button>
    </div>
  )

  return (
    <div className="sg">
      <header className="sg-header">
        <div className="sg-brand">
          <img src="/volley-tech-logo.png" alt="" className="sg-logo" draggable={false} />
          <span className="sg-wordmark">
            VOLLEY<span>TECH</span>
          </span>
          <span className="sg-brand-divider" aria-hidden="true" />
          <div className="sg-title">
            <ClipboardList className="size-9" aria-hidden="true" />
            <div>
              <strong>Summary Game</strong>
              <small>Súmula Digital</small>
              {championshipName && (
                <span className="sg-champ">
                  <Trophy className="size-3" aria-hidden="true" />
                  {championshipName}
                </span>
              )}
            </div>
          </div>
        </div>

        <nav className="sg-actions" aria-label="Ações do jogo">
          <button type="button" className="sg-pill" onClick={onShowReport}>
            <ClipboardList className="size-5" aria-hidden="true" />
            Súmula
          </button>
          <button type="button" className="sg-pill sg-pill--orange" onClick={() => setShowLineup(true)}>
            <LayoutGrid className="size-5" aria-hidden="true" />
            Escalação
          </button>
          <button type="button" className="sg-pill" onClick={onEndGame}>
            <Flag className="size-5" aria-hidden="true" />
            Encerrar Jogo
          </button>
        </nav>
      </header>

      <div className="sg-body">
        <div className="sg-teams">
          <div className="sg-team-card">
            <h2>{teamA.name}</h2>
            <span className="sg-badge">Equipe A</span>
          </div>

          <div className="sg-set">
            <small>SET ATUAL</small>
            <div className="sg-set-row">
              <button type="button" className="sg-chevron" disabled aria-label="Set anterior indisponível">
                <ChevronLeft className="size-9" aria-hidden="true" />
              </button>
              <div className="sg-set-num">{currentSet}</div>
              <button
                type="button"
                className="sg-chevron"
                onClick={onEndSet}
                aria-label="Encerrar set atual"
                title="Encerrar set"
              >
                <ChevronRight className="size-9" aria-hidden="true" />
              </button>
            </div>
            <small>Melhor de {maxSets}</small>
          </div>

          <div className="sg-team-card sg-team-card--b">
            <h2>{teamB.name}</h2>
            <span className="sg-badge sg-badge--orange">Equipe B</span>
          </div>
        </div>

        <div className="sg-court" role="group" aria-label="Quadra">
          <svg className="sg-court-svg" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="sg-floor" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ff9a14" />
                <stop offset="1" stopColor="#f07400" />
              </linearGradient>
            </defs>
            <polygon points="45,0 955,0 1000,400 0,400" fill="url(#sg-floor)" />
            <polygon
              points="45,0 955,0 1000,400 0,400"
              fill="none"
              stroke="#fff"
              strokeWidth="6"
              vectorEffect="non-scaling-stroke"
            />
            <g stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke" opacity="0.85">
              <line x1="30" y1="133" x2="970" y2="133" vectorEffect="non-scaling-stroke" />
              <line x1="15" y1="266" x2="985" y2="266" vectorEffect="non-scaling-stroke" />
              <line x1="325" y1="0" x2="305" y2="400" strokeDasharray="10 8" vectorEffect="non-scaling-stroke" />
              <line x1="675" y1="0" x2="695" y2="400" strokeDasharray="10 8" vectorEffect="non-scaling-stroke" />
            </g>
          </svg>

          <div className="sg-net" aria-hidden="true" />

          {[1, 2, 3, 4, 5, 6].map((position) => {
            const player = teamA.formation[position - 1]
            return (
              <CourtSpot
                key={`A-${position}`}
                team="A"
                position={position}
                player={player}
                selected={selectedPlayerForSub?.team === "A" && selectedPlayerForSub.player === player}
                onClick={() => player && onPlayerClick("A", player)}
              />
            )
          })}
          {[1, 2, 3, 4, 5, 6].map((position) => {
            const player = teamB.formation[position - 1]
            return (
              <CourtSpot
                key={`B-${position}`}
                team="B"
                position={position}
                player={player}
                selected={selectedPlayerForSub?.team === "B" && selectedPlayerForSub.player === player}
                onClick={() => player && onPlayerClick("B", player)}
              />
            )
          })}

          <button
            type="button"
            className="sg-rotate sg-rotate--a"
            onClick={() => onRotate("A")}
            title="Girar Equipe A"
            aria-label="Girar Equipe A"
          >
            <RotateCw className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sg-rotate sg-rotate--b"
            onClick={() => onRotate("B")}
            title="Girar Equipe B"
            aria-label="Girar Equipe B"
          >
            <RotateCw className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="sg-strip">
          <div className="sg-strip-side">
            <span>
              {teamA.name} <em>- Equipe A</em>
            </span>
            <div className="sg-setbox">Sets: {teamA.sets}</div>
          </div>
          <div className="sg-strip-logo" aria-hidden="true">
            <img src="/volley-tech-logo.png" alt="" draggable={false} />
            VOLLEY<span>TECH</span>
          </div>
          <div className="sg-strip-side sg-strip-side--b">
            <div className="sg-setbox sg-setbox--orange">Sets: {teamB.sets}</div>
            <span>
              {teamB.name} <em>- Equipe B</em>
            </span>
          </div>
        </div>

        <div className="sg-panels">
          <TeamPanel
            id="A"
            team={teamA}
            armed={selectedPlayerForSub?.team === "A"}
            onBenchClick={onBenchClick}
            onAddPoint={onAddPoint}
            onRemovePoint={onRemovePoint}
            onAddTimeout={onAddTimeout}
            onAddPenalty={onAddPenalty}
          />
          <TeamPanel
            id="B"
            team={teamB}
            armed={selectedPlayerForSub?.team === "B"}
            onBenchClick={onBenchClick}
            onAddPoint={onAddPoint}
            onRemovePoint={onRemovePoint}
            onAddTimeout={onAddTimeout}
            onAddPenalty={onAddPenalty}
          />
        </div>
      </div>

      <Dialog open={showLineup} onOpenChange={setShowLineup}>
        <DialogContent className="sg-dialog max-w-2xl">
          <DialogHeader>
            <DialogTitle>Escalação em quadra</DialogTitle>
            <DialogDescription style={{ color: "#9fb2d6" }}>
              Jogadores atuais por posição. Use &quot;Girar equipe&quot; para rodar o rodízio manualmente.
            </DialogDescription>
          </DialogHeader>
          <div className="sg-lineup">
            {renderLineup("A", teamA)}
            {renderLineup("B", teamB)}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
