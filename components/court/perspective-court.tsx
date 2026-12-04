"use client"

import { useId, type ReactNode } from "react"

const NET_Y = 52
const BOTTOM_Y = 242
const TOP_LEFT = 58
const TOP_RIGHT = 182
const BOTTOM_LEFT = 12
const BOTTOM_RIGHT = 228

export const COURT_NAVY = "#0b1b33"
export const COURT_ORANGE = "#f97316"
export const COURT_BLUE = "#2563eb"

export interface CourtZone {
  zone: number
  u: number
  v: number
}

/** u: 0 (esquerda) a 1 (direita); v: 0 (rede) a 1 (fundo da quadra). Valores fora desse intervalo caem fora da quadra. */
export function projectCourt(u: number, v: number): [number, number] {
  const y = NET_Y + (BOTTOM_Y - NET_Y) * v
  const left = TOP_LEFT + (BOTTOM_LEFT - TOP_LEFT) * v
  const right = TOP_RIGHT + (BOTTOM_RIGHT - TOP_RIGHT) * v
  return [left + (right - left) * u, y]
}

/** Vista do atacante: P2 à esquerda enfrenta a zona 4 e P4 à direita enfrenta a zona 2. */
export const ZONE_COLUMNS: Record<number, number> = { 4: 1 / 6, 3: 0.5, 2: 5 / 6, 7: 1 / 6, 8: 0.5, 9: 5 / 6, 5: 1 / 6, 6: 0.5, 1: 5 / 6 }

export function CourtChip({ x, y, r = 9, label, fill = "#0f172a", stroke = "#38bdf8", textColor = "#f8fafc", fontSize = 9 }: { x: number; y: number; r?: number; label: string; fill?: string; stroke?: string; textColor?: string; fontSize?: number }) {
  return <g>
    <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth="1.5" />
    <text x={x} y={y + fontSize * 0.36} textAnchor="middle" fontSize={fontSize} fontWeight="bold" fill={textColor} fontFamily="var(--font-mono), ui-monospace, monospace">{label}</text>
  </g>
}

export function PerspectiveCourt({ zones, ariaLabel, children }: { zones: CourtZone[]; ariaLabel: string; children: (glowId: string) => ReactNode }) {
  const id = useId().replace(/:/g, "")
  const corners = [projectCourt(0, 0), projectCourt(1, 0), projectCourt(1, 1), projectCourt(0, 1)]
  const floorLines = [1, 2, 3, 4, 5, 6, 7].map(k => [projectCourt(k / 8, 0), projectCourt(k / 8, 1)])
  const [threeLeft, threeY] = projectCourt(0, 1 / 3)
  const [threeRight] = projectCourt(1, 1 / 3)
  const [netLeftX, netY] = projectCourt(-0.03, 0)
  const [netRightX] = projectCourt(1.03, 0)
  return <svg viewBox="0 0 240 262" role="img" aria-label={ariaLabel} className="block w-full">
    <defs>
      <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f8fafc" /><stop offset="100%" stopColor="#cbd5e1" /></linearGradient>
      <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.5" /></filter>
    </defs>
    <polygon points={corners.map(c => c.join(",")).join(" ")} fill={`url(#${id}-floor)`} stroke="#e2e8f0" strokeWidth="3.5" strokeLinejoin="round" filter={`url(#${id}-shadow)`} />
    {floorLines.map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#94a3b8" strokeOpacity="0.22" strokeWidth="0.8" />)}
    {[1 / 3, 2 / 3].map(u => { const [a, b] = [projectCourt(u, 0), projectCourt(u, 1)]; return <line key={u} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={COURT_NAVY} strokeOpacity="0.28" strokeWidth="1" strokeDasharray="3 4" /> })}
    <line x1={threeLeft} y1={threeY} x2={threeRight} y2={threeY} stroke={COURT_NAVY} strokeWidth="1.8" strokeDasharray="8 4" />
    <text x={threeRight - 6} y={threeY - 4} textAnchor="end" fontSize="7" fontWeight="bold" fill={COURT_NAVY} fillOpacity="0.7" fontFamily="var(--font-mono), ui-monospace, monospace">3 m</text>
    <line x1={netLeftX} y1={netY} x2={netRightX} y2={netY} stroke={COURT_NAVY} strokeWidth="4" strokeDasharray="6 2.5" />
    <line x1={netLeftX} y1={netY - 3} x2={netRightX} y2={netY - 3} stroke="#e2e8f0" strokeWidth="1" strokeOpacity="0.8" />
    <text x={netRightX + 6} y={netY + 3} fontSize="8" fontWeight="bold" letterSpacing="1.5" fill={COURT_ORANGE} fontFamily="var(--font-mono), ui-monospace, monospace">REDE</text>
    {zones.map(({ zone, u, v }) => { const [x, y] = projectCourt(u, v); return <CourtChip key={zone} x={x} y={y} r={8} label={String(zone)} fill="rgba(11,27,51,0.78)" stroke="rgba(56,189,248,0.55)" fontSize={9.5} /> })}
    {children(`${id}-glow`)}
  </svg>
}
