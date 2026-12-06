"use client"

import { attackLineColors } from "@/lib/attack/volley-stats"
import { COURT_ORANGE, CourtArrow, CourtChip, CourtPill, PerspectiveCourt, ZONE_COLUMNS, ZONE_ROWS, projectCourt, type CourtZone } from "@/components/court/perspective-court"

export interface AttackCourtLine {
  attackType: string
  percentage: number
  color?: string
  line: { startX: number; startY: number; endX: number; endY: number }
}

// Coordenadas planas das linhas (x 5 a 195, y 25 a 215) convertidas para a quadra em perspectiva.
const toCourt = (x: number, y: number) => projectCourt((x - 5) / 190, (y - 25) / 190)

const ZONES: CourtZone[] = [4, 3, 2, 5, 6, 1].map(zone => ({ zone, u: ZONE_COLUMNS[zone], v: ZONE_ROWS[zone] }))
const ATTACKERS = [
  { label: "P2", x: 20 },
  { label: "P3", x: 100 },
  { label: "P4", x: 180 },
]

export function AttackCourt({ lines }: { lines: AttackCourtLine[] }) {
  return (
    <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-orange-500/40 bg-gradient-to-br from-slate-950 via-[#0a1f3d] to-slate-950 p-3 shadow-[0_0_30px_-8px_rgba(249,115,22,0.45)]">
      <div className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-orange-500/20 blur-3xl" />
      <PerspectiveCourt zones={ZONES} ariaLabel="Quadra de destino do ataque: P2, P3 e P4 na rede; zonas 4, 3 e 2 na frente e 5, 6 e 1 no fundo, com P2 enfrentando a zona 4 e P4 enfrentando a zona 2">
        {(glow) => (
          <>
            {lines.map((l, i) => {
              const color = l.color ?? attackLineColors[l.attackType as keyof typeof attackLineColors] ?? COURT_ORANGE
              const [x1, y1] = toCourt(l.line.startX, 25)
              const [x2, y2] = toCourt(l.line.endX, l.line.endY)
              const midX = (x1 + x2) / 2
              const midY = (y1 + y2) / 2
              return (
                <g key={`${l.attackType}-${i}`}>
                  <CourtArrow x1={x1} y1={y1} x2={x2} y2={y2} color={color} width={Math.min(5, Math.max(2.4, l.percentage / 20))} glow={glow} />
                  <CourtChip x={midX} y={midY} r={11} label={`${l.percentage}%`} fill={color} stroke="#fff" fontSize={8.5} />
                </g>
              )
            })}
            {ATTACKERS.map(({ label, x }) => {
              const [cx, cy] = toCourt(x, 25)
              return <CourtPill key={label} x={cx} y={cy} label={label} fontSize={8.5} />
            })}
          </>
        )}
      </PerspectiveCourt>
    </div>
  )
}
