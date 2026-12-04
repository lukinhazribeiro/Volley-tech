"use client"

import { useId } from "react"
import { attackLineColors } from "@/lib/attack/volley-stats"

export interface AttackCourtLine {
  attackType: string
  percentage: number
  line: { startX: number; startY: number; endX: number; endY: number }
}

const CYAN = "#22d3ee"
const ORANGE = "#fb923c"

// Quadra adversária vista de trás: P2 (esquerda) enfrenta a zona 4 e P4 (direita) enfrenta a zona 2.
const FRONT_ZONES = [
  { zone: 4, x: 36.7 },
  { zone: 3, x: 100 },
  { zone: 2, x: 163.3 },
]
const BACK_ZONES = [
  { zone: 5, x: 36.7 },
  { zone: 6, x: 100 },
  { zone: 1, x: 163.3 },
]
const ATTACKERS = [
  { label: "P2", x: 20 },
  { label: "P3", x: 100 },
  { label: "P4", x: 180 },
]

export function AttackCourt({ lines }: { lines: AttackCourtLine[] }) {
  const id = useId().replace(/:/g, "")

  return (
    <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-3 shadow-[0_0_30px_-8px_rgba(34,211,238,0.4)]">
      <div className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-cyan-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-orange-500/20 blur-3xl" />
      <span className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 border-l-2 border-t-2 border-cyan-400/60" />
      <span className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 border-r-2 border-t-2 border-cyan-400/60" />
      <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 border-b-2 border-l-2 border-orange-400/60" />
      <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 border-b-2 border-r-2 border-orange-400/60" />

      <svg
        viewBox="0 0 200 225"
        className="relative block w-full"
        role="img"
        aria-label="Quadra de destino do ataque: zonas 4, 3 e 2 na frente e 5, 6 e 1 no fundo, vistas de trás da quadra adversária"
      >
        <defs>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect x="5" y="30" width="190" height="185" fill={CYAN} fillOpacity="0.05" stroke={CYAN} strokeOpacity="0.55" strokeWidth="1.5" />
        {[68.3, 131.7].map((x) => (
          <line key={x} x1={x} y1="30" x2={x} y2="215" stroke={CYAN} strokeOpacity="0.25" strokeWidth="1" strokeDasharray="3 4" />
        ))}
        <line x1="5" y1="75" x2="195" y2="75" stroke={CYAN} strokeOpacity="0.55" strokeWidth="1.2" />
        <text x="191" y="72" textAnchor="end" fontSize="6" fill={CYAN} fillOpacity="0.7" fontFamily="var(--font-mono), monospace">3 m</text>

        {[...FRONT_ZONES.map((z) => ({ ...z, y: 46 })), ...BACK_ZONES.map((z) => ({ ...z, y: 204 }))].map(({ zone, x, y }) => (
          <g key={zone}>
            <circle cx={x} cy={y} r="8.5" fill="#020617" stroke={CYAN} strokeOpacity="0.5" strokeWidth="1" />
            <text x={x} y={y + 3.8} textAnchor="middle" fontSize="11" fontWeight="bold" fill="#67e8f9" fontFamily="var(--font-mono), monospace">{zone}</text>
          </g>
        ))}

        <line x1="2" y1="25" x2="198" y2="25" stroke={ORANGE} strokeWidth="3" style={{ filter: `url(#${id}-glow)` }} />
        <text x="100" y="13" textAnchor="middle" fontSize="7" letterSpacing="3" fill={ORANGE} fontWeight="bold">REDE</text>

        {lines.map((l, i) => {
          const color = attackLineColors[l.attackType as keyof typeof attackLineColors] ?? ORANGE
          const x1 = l.line.startX
          const y1 = l.line.startY + 20
          const { endX: x2, endY: y2 } = l.line
          const midX = (x1 + x2) / 2
          const midY = (y1 + y2) / 2
          return (
            <g key={`${l.attackType}-${i}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={Math.max(2.5, l.percentage / 9)} strokeLinecap="round" opacity="0.95" style={{ filter: `url(#${id}-glow)` }} />
              <circle cx={x2} cy={y2} r="4" fill={color} style={{ filter: `url(#${id}-glow)` }} />
              <circle cx={midX} cy={midY} r="11" fill="#020617" stroke={color} strokeWidth="1.5" />
              <text x={midX} y={midY + 3.2} textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#f8fafc" fontFamily="var(--font-mono), monospace">{l.percentage}%</text>
            </g>
          )
        })}

        {ATTACKERS.map(({ label, x }) => (
          <g key={label}>
            <circle cx={x} cy="25" r="10" fill="#0f172a" stroke={CYAN} strokeWidth="2" style={{ filter: `url(#${id}-glow)` }} />
            <text x={x} y="28.5" textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#e2e8f0">{label}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}
