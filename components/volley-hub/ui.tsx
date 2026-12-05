"use client"

import type { ComponentType, ReactNode } from "react"
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronLeft } from "lucide-react"
import type { Trend } from "@/lib/hub/stats"

/** Cores fixas por fundamento (mesma paleta dos painéis do Observe Volleyball). */
export const FUND_COLORS: Record<string, string> = {
  ataque: "#ff8a00",
  recepcao: "#2494e8",
  defesa: "#34d399",
  bloqueio: "#b4c4d1",
  saque: "#fbbf24",
}

type IconType = ComponentType<{ className?: string }>

/* ------------------------------------------------------------------ */
/* Containers                                                          */
/* ------------------------------------------------------------------ */

/**
 * Painel do Hub. Quando recebe `title`, desenha o cabeçalho no padrão dos
 * painéis de análise do Observe: ícone em destaque, título forte e divisória.
 */
export function HubCard({
  children,
  className = "",
  onClick,
  title,
  description,
  icon: Icon,
  action,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
  title?: ReactNode
  description?: string
  icon?: IconType
  action?: ReactNode
}) {
  return (
    <section
      onClick={onClick}
      className={`relative min-w-0 overflow-hidden rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] shadow-sm shadow-black/20 ${
        onClick
          ? "cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--hub-accent)]/70"
          : ""
      } ${className}`}
    >
      {(title || description) && (
        <header className="flex items-start justify-between gap-3 border-b border-[var(--hub-border)] px-5 pb-3 pt-4">
          <div className="flex min-w-0 items-start gap-2.5">
            {Icon && (
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[var(--hub-accent-soft)]">
                <Icon className="size-4 text-[var(--hub-accent)]" />
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h3 className="text-[15px] font-extrabold uppercase tracking-wide text-[var(--hub-text)]">{title}</h3>
              )}
              {description && (
                <p className="mt-0.5 text-pretty text-xs leading-relaxed text-[var(--hub-muted)]">{description}</p>
              )}
            </div>
          </div>
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

/** Cabeçalho de página: eyebrow laranja, título forte e linha de destaque. */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-[3px] border-[var(--hub-accent)] pb-4">
      <div className="min-w-0">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[var(--hub-accent)]">{eyebrow}</p>
        <h1 className="mt-1 text-balance text-3xl font-black uppercase italic tracking-tight text-[var(--hub-text)] sm:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">{description}</p>
        )}
      </div>
      {action}
    </div>
  )
}

export function SectionTitle({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div className="mb-4 border-b border-[var(--hub-border-strong)] pb-2">
      {eyebrow && (
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--hub-accent)]">{eyebrow}</p>
      )}
      <h2 className="mt-0.5 text-lg font-extrabold uppercase italic tracking-tight text-[var(--hub-text)]">{title}</h2>
    </div>
  )
}

export function BackButton({ onClick, children = "Todas as atletas" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] px-3 py-1.5 text-sm font-semibold text-[var(--hub-text)] transition-colors hover:border-[var(--hub-accent)] hover:text-[var(--hub-accent)]"
    >
      <ChevronLeft className="size-4" />
      {children}
    </button>
  )
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--hub-border-strong)] bg-[var(--hub-surface)]/50 p-8 text-center">
      <p className="font-bold text-[var(--hub-text)]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-pretty text-sm text-[var(--hub-muted)]">{description}</p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Atleta                                                              */
/* ------------------------------------------------------------------ */

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const cls = { sm: "size-10 text-sm", md: "size-12 text-base", lg: "size-16 text-xl" }[size]
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--hub-accent)] to-[oklch(0.58_0.19_35)] font-black italic text-black ${cls}`}
    >
      {initialsOf(name) || "?"}
    </span>
  )
}

/** Cabeçalho de perfil de atleta/equipe, com avatar, metadados e KPIs. */
export function ProfileHero({
  eyebrow,
  name,
  meta,
  avatar,
  children,
  actions,
}: {
  eyebrow: string
  name: string
  meta?: string[]
  avatar?: ReactNode
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--hub-border-strong)] bg-gradient-to-br from-[var(--hub-surface)] via-[var(--hub-surface)] to-[var(--hub-bg-deep)] p-5">
      <div className="flex flex-wrap items-center gap-4">
        {avatar ?? <Avatar name={name} size="lg" />}
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--hub-accent)]">{eyebrow}</p>
          <h2 className="truncate text-2xl font-black uppercase italic tracking-tight text-[var(--hub-text)]">{name}</h2>
          {meta && meta.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {meta.map((m) => (
                <span
                  key={m}
                  className="rounded-md border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] px-2 py-0.5 text-xs font-semibold text-[var(--hub-muted)]"
                >
                  {m}
                </span>
              ))}
            </div>
          )}
        </div>
        {children}
        {actions}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Indicadores                                                         */
/* ------------------------------------------------------------------ */

const TREND_MAP = {
  up: { icon: ArrowUpRight, label: "Evoluiu", cls: "text-emerald-400 bg-emerald-400/10" },
  stable: { icon: ArrowRight, label: "Estável", cls: "text-amber-400 bg-amber-400/10" },
  down: { icon: ArrowDownRight, label: "Caiu", cls: "text-red-400 bg-red-400/10" },
}

export function TrendBadge({ trend }: { trend: Trend }) {
  const { icon: Icon, label, cls } = TREND_MAP[trend]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      <Icon className="size-3" />
      {label}
    </span>
  )
}

/** Cor do índice (0-100): quanto maior, mais verde; quanto menor, mais quente. */
export function scoreColor(value: number): string {
  if (value >= 75) return "#34d399"
  if (value >= 55) return "#2494e8"
  if (value >= 40) return "#fbbf24"
  return "#f87171"
}

/** Anel SVG de pontuação (0-100) com valor central — mesmo padrão dos anéis do Observe. */
export function ScoreRing({
  value,
  size = 112,
  stroke = 12,
  color,
  label,
  sublabel,
  max = 100,
}: {
  value: number | null
  size?: number
  stroke?: number
  color?: string
  label?: string
  sublabel?: string
  max?: number
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = value == null ? 0 : Math.max(0, Math.min(1, value / max))
  const tint = color ?? (value == null ? "var(--hub-border-strong)" : scoreColor((value / max) * 100))
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label ?? "Índice"}: ${value ?? "sem dados"}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--hub-bg-deep)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tint}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-black tabular-nums leading-none text-[var(--hub-text)]"
          style={{ fontSize: size * 0.28 }}
        >
          {value ?? "—"}
        </span>
        {label && (
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">{label}</span>
        )}
        {sublabel && <span className="text-[10px] text-[var(--hub-muted)]">{sublabel}</span>}
      </div>
    </div>
  )
}

/** Bloco de métrica: ícone, rótulo, valor grande e legenda. */
export function KpiTile({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon?: IconType
  label: string
  value: ReactNode
  hint?: string
  accent?: string
}) {
  return (
    <div className="rounded-xl border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] p-4">
      <div className="flex items-center gap-1.5 text-[var(--hub-muted)]">
        {Icon && <Icon className="size-3.5" />}
        <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-1.5 text-3xl font-black tabular-nums leading-none" style={{ color: accent ?? "var(--hub-text)" }}>
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs text-[var(--hub-muted)]">{hint}</p>}
    </div>
  )
}

export function StatBar({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-[var(--hub-muted)]">{label}</span>
        <span className="font-bold text-[var(--hub-text)]">{value}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--hub-bg-deep)]">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color ?? "var(--hub-accent)" }}
        />
      </div>
    </div>
  )
}

/** Linha de indicador de evolução: fundamento, barra colorida, percentual e tendência. */
export function EvolutionRow({
  label,
  percent,
  trend,
  hint,
  color,
}: {
  label: string
  percent: number
  trend: Trend
  hint?: string
  color?: string
}) {
  const tint = color ?? "var(--hub-accent)"
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="flex w-32 shrink-0 items-center gap-2.5">
        <span className="size-3 shrink-0 rounded-[3px]" style={{ background: tint }} aria-hidden="true" />
        <div>
          <p className="text-sm font-bold text-[var(--hub-text)]">{label}</p>
          {hint && <p className="text-[11px] text-[var(--hub-muted)]">{hint}</p>}
        </div>
      </div>
      <div className="min-w-24 flex-1">
        <div className="h-2.5 overflow-hidden rounded-full bg-[var(--hub-bg-deep)]">
          <div
            className="h-full rounded-full transition-[width] duration-700 ease-out"
            style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: tint }}
          />
        </div>
      </div>
      <span className="w-12 shrink-0 text-right text-base font-black tabular-nums text-[var(--hub-text)]">
        {percent}%
      </span>
      <div className="w-24 shrink-0 text-right">
        <TrendBadge trend={trend} />
      </div>
    </div>
  )
}

/** Selo do índice IPTV (0-100) com rótulo e tendência opcional. */
export function IptvBadge({ value, trend, label = "IPTV" }: { value: number; trend?: Trend; label?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-bg-deep)] py-2 pl-4 pr-2">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--hub-muted)]">{label}</p>
        {trend && (
          <div className="mt-1">
            <TrendBadge trend={trend} />
          </div>
        )}
      </div>
      <ScoreRing value={value} size={68} stroke={7} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Gráficos (Recharts)                                                 */
/* ------------------------------------------------------------------ */

export const chartAxisTick = { fontSize: 11, fill: "var(--hub-muted)" }

export const chartTooltipStyle = {
  background: "var(--hub-bg-deep)",
  border: "1px solid var(--hub-border-strong)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--hub-text)",
  boxShadow: "0 8px 24px rgb(0 0 0 / 0.35)",
} as const
