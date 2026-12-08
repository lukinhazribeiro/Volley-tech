import { Users, UserCheck, UserX, CircleDollarSign, AlertCircle } from "lucide-react"

const icons = {
  Users,
  UserCheck,
  UserX,
  CircleDollarSign,
  AlertCircle,
} as const

export type StatIcon = keyof typeof icons

type Tone = "primary" | "success" | "destructive" | "info" | "chart-5"

const toneMap: Record<Tone, string> = {
  primary: "var(--color-primary)",
  success: "var(--color-success)",
  destructive: "var(--color-destructive)",
  info: "var(--color-info)",
  "chart-5": "var(--color-chart-5)",
}

function Ring({ percent, color }: { percent: number; color: string }) {
  const value = Math.max(0, Math.min(percent, 100))
  const r = 34
  const c = 2 * Math.PI * r
  const offset = c - (value / 100) * c
  return (
    <div
      className="relative h-[84px] w-[84px] shrink-0"
      role="img"
      aria-label={`${value}%`}
    >
      <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--color-muted)" strokeWidth="8" />
        <circle
          cx="42"
          cy="42"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-base font-black italic">{value}%</span>
    </div>
  )
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  tone = "primary",
  percent,
}: {
  title: string
  value: string
  subtitle?: string
  icon: StatIcon
  tone?: Tone
  percent: number
}) {
  const Icon = icons[icon]
  const color = toneMap[tone]

  return (
    <div
      className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-border border-t-4 bg-card p-4"
      style={{ borderTopColor: color }}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-black uppercase tracking-wide text-muted-foreground">
          <Icon className="h-4 w-4 shrink-0" style={{ color }} />
          <span className="truncate">{title}</span>
        </p>
        <p className="mt-2 truncate text-2xl font-black italic tracking-tight">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <Ring percent={percent} color={color} />
    </div>
  )
}
