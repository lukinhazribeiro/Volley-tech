"use client"

import { useId, type ReactNode } from "react"

const NET_Y = 40
const BOTTOM_Y = 190
const TOP_LEFT = 52
const TOP_RIGHT = 188
const BOTTOM_LEFT = 8
const BOTTOM_RIGHT = 232
/** A borda superior fica um pouco acima da rede, como na quadra de referência. */
const V_TOP = -0.17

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

/** Linhas das zonas de destino: frente (4, 3, 2), meio (7, 8, 9) e fundo (5, 6, 1). */
export const ZONE_ROWS: Record<number, number> = { 4: 0.2, 3: 0.2, 2: 0.2, 7: 0.55, 8: 0.55, 9: 0.55, 5: 0.88, 6: 0.88, 1: 0.88 }

const MONO = "var(--font-mono), ui-monospace, monospace"

export function CourtChip({ x, y, r = 9, label, fill = "#0f172a", stroke = "#38bdf8", textColor = "#f8fafc", fontSize = 9 }: { x: number; y: number; r?: number; label: string; fill?: string; stroke?: string; textColor?: string; fontSize?: number }) {
  return <g>
    <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth="1.5" />
    <text x={x} y={y + fontSize * 0.36} textAnchor="middle" fontSize={fontSize} fontWeight="bold" fill={textColor} fontFamily={MONO}>{label}</text>
  </g>
}

/** Pílula azul das origens de ataque, posicionada sobre a rede. */
export function CourtPill({ x, y, label, fontSize = 8 }: { x: number; y: number; label: string; fontSize?: number }) {
  const height = 15
  const width = Math.max(24, label.length * fontSize * 0.66 + 12)
  return <g>
    <rect x={x - width / 2} y={y - height / 2} width={width} height={height} rx={height / 2} fill="#1d4ed8" stroke="#bfdbfe" strokeWidth="1.4" />
    <text x={x} y={y + fontSize * 0.36} textAnchor="middle" fontSize={fontSize} fontWeight="bold" fill="#fff" fontFamily={MONO}>{label}</text>
  </g>
}

/** Linha com ponta de seta no destino. `trim` recua a ponta para não cobrir o marcador da zona. */
export function CourtArrow({ x1, y1, x2, y2, color, width, glow, trim = 0 }: { x1: number; y1: number; x2: number; y2: number; color: string; width: number; glow: string; trim?: number }) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / length
  const uy = (y2 - y1) / length
  const tipX = x2 - ux * trim
  const tipY = y2 - uy * trim
  const head = Math.min(Math.max(length - trim, 0) * 0.45, 5 + width)
  const half = head * 0.6
  const baseX = tipX - ux * head
  const baseY = tipY - uy * head
  return <g>
    <line x1={x1} y1={y1} x2={baseX} y2={baseY} stroke={color} strokeWidth={width} strokeLinecap="round" style={{ filter: `url(#${glow})` }} />
    <polygon points={`${tipX},${tipY} ${baseX - uy * half},${baseY + ux * half} ${baseX + uy * half},${baseY - ux * half}`} fill={color} stroke="#fff" strokeWidth="0.8" strokeLinejoin="round" />
  </g>
}

export function PerspectiveCourt({ zones, ariaLabel, children }: { zones: CourtZone[]; ariaLabel: string; children: (glowId: string) => ReactNode }) {
  const id = useId().replace(/:/g, "")
  const corners = [projectCourt(0, V_TOP), projectCourt(1, V_TOP), projectCourt(1, 1), projectCourt(0, 1)]
  const rim = [projectCourt(0.012, V_TOP + 0.03), projectCourt(0.988, V_TOP + 0.03), projectCourt(0.988, 0.985), projectCourt(0.012, 0.985)]
  const floorLines = [1, 2, 3, 4, 5, 6, 7].map(k => [projectCourt(k / 8, V_TOP), projectCourt(k / 8, 1)])
  const [threeLeft, threeY] = projectCourt(0, 1 / 3)
  const [threeRight] = projectCourt(1, 1 / 3)
  const [netLeftX, netY] = projectCourt(0, 0)
  const [netRightX] = projectCourt(1, 0)
  const [netCenterX] = projectCourt(0.5, 0)
  const points = (list: [number, number][]) => list.map(c => c.join(",")).join(" ")
  return <svg viewBox="0 0 240 204" role="img" aria-label={ariaLabel} className="block w-full">
    <defs>
      <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#dbe3ee" /></linearGradient>
      <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.4" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.45" /></filter>
    </defs>
    <polygon points={points(corners)} fill={`url(#${id}-floor)`} stroke={COURT_NAVY} strokeWidth="4.5" strokeLinejoin="round" filter={`url(#${id}-shadow)`} />
    <polygon points={points(rim)} fill="none" stroke="#fff" strokeOpacity="0.95" strokeWidth="1.3" strokeLinejoin="round" />
    {floorLines.map(([a, b], i) => <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#94a3b8" strokeOpacity="0.2" strokeWidth="0.8" />)}
    <line x1={threeLeft} y1={threeY} x2={threeRight} y2={threeY} stroke={COURT_NAVY} strokeWidth="1.6" strokeDasharray="7 4" />
    <line x1={netLeftX} y1={netY} x2={netRightX} y2={netY} stroke={COURT_NAVY} strokeWidth="2.6" strokeDasharray="6 3" />
    <text x={netCenterX} y={netY - 12} textAnchor="middle" fontSize="8" fontWeight="bold" letterSpacing="1.8" fill={COURT_NAVY} fontFamily={MONO}>REDE</text>
    {zones.map(({ zone, u, v }) => {
      const [x, y] = projectCourt(u, v)
      return v > 0.7
        ? <CourtChip key={zone} x={x} y={y} r={9} label={`P${zone}`} fill="#e2e8f0" stroke="#fff" textColor={COURT_NAVY} fontSize={8} />
        : <CourtChip key={zone} x={x} y={y} r={5.5} label={String(zone)} fill="rgba(148,163,184,0.32)" stroke="rgba(100,116,139,0.35)" textColor="rgba(11,27,51,0.62)" fontSize={6.5} />
    })}
    {children(`${id}-glow`)}
  </svg>
}
