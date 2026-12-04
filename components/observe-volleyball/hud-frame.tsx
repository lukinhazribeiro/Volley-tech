export const HUD_TEAM_COLOR = { A: "#22d3ee", B: "#fb923c" } as const

export function HudFrame({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`obs-hud ${className}`}>
    <span className="obs-hud-glow cyan" aria-hidden="true" />
    <span className="obs-hud-glow orange" aria-hidden="true" />
    <span className="obs-hud-corner tl" aria-hidden="true" />
    <span className="obs-hud-corner tr" aria-hidden="true" />
    <span className="obs-hud-corner bl" aria-hidden="true" />
    <span className="obs-hud-corner br" aria-hidden="true" />
    {children}
  </div>
}
