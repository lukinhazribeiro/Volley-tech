"use client"

import { useMemo, useState } from "react"
import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  CornerRightUp,
  Crosshair,
  Hand,
  HandHelping,
  RefreshCw,
  Play as PlayIcon,
  Volleyball,
  X,
} from "lucide-react"
import {
  type AttackType,
  type Play,
  type SetPosition,
  type Setters,
  type Team,
  type TeamNames,
  attackLineColors,
  getSetterName,
  positionLabels,
  setPositions,
} from "@/lib/attack/volley-stats"
import {
  type ResultClass,
  buildCourtLines,
  countByAttackType,
  countByPosition,
  directionDistribution,
  resultClassMeta,
  resultClassOrder,
  summarizeResults,
} from "@/lib/attack/team-analysis"
import { AttackCourt } from "@/components/attack/attack-court"

const RESULT_ICON: Record<ResultClass, React.ReactNode> = {
  ponto: <Check className="size-5 stroke-[3]" aria-hidden="true" />,
  certo: <PlayIcon className="size-5 fill-current" aria-hidden="true" />,
  rebote: <RefreshCw className="size-5 stroke-[2.5]" aria-hidden="true" />,
  erro: <X className="size-5 stroke-[3]" aria-hidden="true" />,
  bloqueado: <Hand className="size-5" aria-hidden="true" />,
}

const SLICE_COLORS = ["#ff8a00", "#2f7bff", "#8b5cf6", "#22c55e", "#ef4444", "#14b8a6", "#eab308", "#ec4899"]
const POSITION_COLORS = ["#ff8a00", "#2f7bff", "#8b5cf6", "#22c55e", "#14b8a6", "#ec4899", "#eab308"]

const ATTACK_ROWS: { value: AttackType; label: string; icon: React.ReactNode; always: boolean }[] = [
  { value: "diagonal_maior", label: "Diag. Maior", icon: <ArrowUpRight className="size-4 stroke-[3]" aria-hidden="true" />, always: true },
  { value: "diagonal_menor", label: "Diag. Menor", icon: <ArrowUpRight className="size-4 stroke-[3]" aria-hidden="true" />, always: true },
  { value: "paralela", label: "Paralela", icon: <ArrowLeftRight className="size-4 stroke-[3]" aria-hidden="true" />, always: true },
  { value: "paragonal", label: "Paragonal", icon: <ArrowUpRight className="size-4 stroke-[3]" aria-hidden="true" />, always: true },
  { value: "pingo", label: "Pingo", icon: <CornerRightUp className="size-4 stroke-[3]" aria-hidden="true" />, always: true },
  { value: "ataque_5", label: "Ataque 5", icon: <span className="text-sm font-black">5</span>, always: true },
  { value: "ataque_1", label: "Ataque 1", icon: <span className="text-sm font-black">1</span>, always: true },
  { value: "reto", label: "Reto", icon: <ArrowUpRight className="size-4 stroke-[3]" aria-hidden="true" />, always: false },
  { value: "bola_gratis", label: "Bola de graça", icon: <Volleyball className="size-4" aria-hidden="true" />, always: false },
  { value: "bola_segunda", label: "Bola de segunda", icon: <Volleyball className="size-4" aria-hidden="true" />, always: false },
]

function Panel({
  title,
  subtitle,
  icon,
  accent = "orange",
  className = "",
  children,
}: {
  title: string
  subtitle?: string
  icon: React.ReactNode
  accent?: "orange" | "blue"
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={`atk-panel ${accent === "orange" ? "atk-panel--orange" : ""} flex flex-col gap-3 p-4 ${className}`}>
      <header className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center text-[var(--atk-orange)]">{icon}</span>
        <div className="min-w-0">
          <h3 className="text-lg font-extrabold leading-tight text-balance">{title}</h3>
          {subtitle && <p className="text-xs text-[var(--atk-muted)]">{subtitle}</p>}
        </div>
      </header>
      {children}
    </section>
  )
}

function SelectPill({
  icon,
  label,
  value,
  onChange,
  options,
}: {
  icon: React.ReactNode
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <label className="atk-select">
      <span className="sr-only">{label}</span>
      {icon}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
    </label>
  )
}

function Ring({
  segments,
  center,
  caption,
  size = 190,
}: {
  segments: { value: number; color: string }[]
  center: string
  caption: string
  size?: number
}) {
  const radius = 46
  const circumference = 2 * Math.PI * radius
  const total = segments.reduce((sum, s) => sum + s.value, 0)
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 1.5 : 0
  let acc = 0
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`${caption}: ${center}`}>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="rgba(142,163,204,0.18)" strokeWidth="14" />
        {total > 0 &&
          segments.map((s, i) => {
            if (s.value <= 0) return null
            const len = (s.value / total) * circumference
            const dash = Math.max(len - gap, 0.5)
            const el = (
              <circle
                key={i}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={s.color}
                strokeWidth="14"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-acc}
                style={{ filter: `drop-shadow(0 0 4px ${s.color}88)` }}
              />
            )
            acc += len
            return el
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-4xl font-black leading-none">{center}</span>
        <span className="mt-1 max-w-[6rem] text-xs font-semibold leading-tight text-[var(--atk-text)]">{caption}</span>
      </div>
    </div>
  )
}

export function TeamAnalysis({
  team,
  onTeamChange,
  plays,
  teamNames,
  settersA,
  settersB,
}: {
  team: Team
  onTeamChange: (team: Team) => void
  plays: Play[]
  teamNames: TeamNames
  settersA: Setters
  settersB: Setters
}) {
  const [setterFilter, setSetterFilter] = useState<"todos" | "1" | "2">("todos")
  const [positionFilter, setPositionFilter] = useState<SetPosition | "todos">("todos")

  const teamPlays = useMemo(() => plays.filter((p) => p.team === team && p.status === "levantamento"), [plays, team])
  const hasSetter = (n: number) => teamPlays.some((p) => p.setter === n)
  const setterPlays = useMemo(
    () => (setterFilter === "todos" ? teamPlays : teamPlays.filter((p) => String(p.setter) === setterFilter)),
    [teamPlays, setterFilter],
  )
  const viewPlays = useMemo(
    () => (positionFilter === "todos" ? setterPlays : setterPlays.filter((p) => p.position === positionFilter)),
    [setterPlays, positionFilter],
  )

  const summary = summarizeResults(setterPlays)
  const positionCounts = countByPosition(setterPlays)
  const typeCounts = countByAttackType(setterPlays)
  const slices = directionDistribution(viewPlays)
  const courtLines = buildCourtLines(viewPlays)

  const setterName =
    setterFilter === "todos" ? teamNames[team] : getSetterName(team, Number(setterFilter), settersA, settersB)
  const pctOf = (n: number) => (summary.total > 0 ? Math.round((n / summary.total) * 100) : 0)

  const setterOptions = [
    { value: "todos", label: "Todos os levantadores" },
    ...[1, 2].map((n) => ({
      value: String(n),
      label: `${getSetterName(team, n, settersA, settersB)}${hasSetter(n) ? "" : " (sem jogadas)"}`,
    })),
  ]

  const filterTabs: { value: SetPosition | "todos"; label: string; count: number }[] = [
    { value: "todos", label: "Ver todas", count: setterPlays.length },
    ...setPositions
      .filter((p) => ["ponta", "meio", "oposto"].includes(p.value) || positionCounts[p.value] > 0)
      .map((p) => ({ value: p.value, label: positionLabels[p.value], count: positionCounts[p.value] })),
  ]

  const attackRows = ATTACK_ROWS.filter((r) => r.always || (typeCounts[r.value] ?? 0) > 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-extrabold leading-tight">{setterName}</h2>
          <p className="text-sm text-[var(--atk-muted)]">Análise de Levantamentos</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectPill
            icon={<BarChart3 className="size-4 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />}
            label="Equipe"
            value={team}
            onChange={(v) => onTeamChange(v as Team)}
            options={[
              { value: "A", label: teamNames.A },
              { value: "B", label: teamNames.B },
            ]}
          />
          <SelectPill
            icon={<HandHelping className="size-4 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />}
            label="Levantador"
            value={setterFilter}
            onChange={(v) => {
              setSetterFilter(v as "todos" | "1" | "2")
              setPositionFilter("todos")
            }}
            options={setterOptions}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        <section className="atk-panel atk-panel--orange flex shrink-0 items-center gap-4 px-4 py-3 md:w-72">
          <HandHelping className="size-12 shrink-0 text-[var(--atk-orange)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xl font-extrabold leading-tight">{setterName}</p>
            <p className="text-sm text-[var(--atk-muted)]">{setterFilter === "todos" ? "Equipe" : "Levantador(a)"}</p>
          </div>
          <div className="border-l border-[rgba(238,243,255,0.25)] pl-4 text-center">
            <p className="text-4xl font-black leading-none">{summary.total}</p>
            <p className="text-sm text-[var(--atk-muted)]">Jogadas</p>
          </div>
        </section>

        <ul className="grid flex-1 grid-cols-5 gap-2">
          {resultClassOrder.map((cls) => {
            const meta = resultClassMeta[cls]
            return (
              <li
                key={cls}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-2 text-center text-white"
                style={{
                  borderColor: meta.color,
                  background: `linear-gradient(180deg, ${meta.color}, ${meta.color}99)`,
                  boxShadow: `0 0 16px ${meta.color}55`,
                }}
              >
                <span className="flex size-7 items-center justify-center rounded-full bg-white/20">{RESULT_ICON[cls]}</span>
                <span className="text-2xl font-black leading-none">{summary.counts[cls]}</span>
                <span className="text-[0.7rem] font-bold leading-tight sm:text-xs">{meta.plural}</span>
                <span className="text-[0.7rem] font-semibold opacity-90 sm:text-xs">{summary.percents[cls]}%</span>
              </li>
            )
          })}
        </ul>
      </div>

      {summary.total === 0 ? (
        <section className="atk-panel p-8 text-center">
          <p className="font-semibold">Nenhuma jogada registrada para {setterName}</p>
          <p className="mt-1 text-sm text-[var(--atk-muted)]">
            Registre levantamentos no coletor para ver quadra, eficiência e distribuição.
          </p>
        </section>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <Panel
              title="Quadra - Direções de Ataque"
              subtitle="Distribuição e eficiência dos levantamentos"
              icon={<Crosshair className="size-8" aria-hidden="true" />}
            >
              <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto]">
                <AttackCourt lines={courtLines} />
                <div className="atk-panel flex flex-col gap-2 p-3 text-sm sm:w-44">
                  <h4 className="border-b border-[rgba(238,243,255,0.2)] pb-1 font-bold">Legenda das Ações</h4>
                  <ul className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-1">
                    {resultClassOrder.map((cls) => (
                      <li key={cls} className="flex items-center gap-2">
                        <span
                          className="size-4 shrink-0 rounded-full"
                          style={{ background: resultClassMeta[cls].color, boxShadow: `0 0 8px ${resultClassMeta[cls].color}` }}
                          aria-hidden="true"
                        />
                        {resultClassMeta[cls].label}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Panel>

            <div className="flex flex-col gap-3">
              <div role="group" aria-label="Filtrar por local de ataque" className="flex flex-wrap gap-2">
                {filterTabs.map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={positionFilter === tab.value}
                    className={`atk-pill ${positionFilter === tab.value ? "atk-pill--orange" : ""}`}
                    onClick={() => setPositionFilter(tab.value)}
                  >
                    {tab.label}
                    {tab.value !== "todos" && <span className="opacity-80">({tab.count})</span>}
                  </button>
                ))}
              </div>
              <Panel title="Distribuição das Direções de Ataque" icon={<Crosshair className="size-7" aria-hidden="true" />} accent="blue" className="flex-1">
                {slices.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[var(--atk-muted)]">Sem ataques neste filtro.</p>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-5">
                    <Ring
                      size={170}
                      center={String(viewPlays.length)}
                      caption="Levantamentos"
                      segments={slices.map((s, i) => ({ value: s.count, color: SLICE_COLORS[i % SLICE_COLORS.length] }))}
                    />
                    <ul className="flex min-w-40 flex-1 flex-col gap-2">
                      {slices.map((s, i) => (
                        <li key={s.label} className="flex items-center gap-2">
                          <span
                            className="size-4 shrink-0 rounded-full"
                            style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }}
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1 leading-tight">
                            <span className="block truncate text-base font-bold">{s.label}</span>
                            <span className="text-sm text-[var(--atk-muted)]">
                              {s.count} ({s.percentage}%)
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Panel>
            </div>
          </div>

          <Panel title="Eficiência do Levantamento" icon={<BarChart3 className="size-8" aria-hidden="true" />}>
            <div className="flex flex-wrap items-center gap-6">
              <Ring
                size={170}
                center={`${summary.efficiency}%`}
                caption="Eficiência"
                segments={[
                  { value: summary.efficiency, color: "#22c55e" },
                  { value: 100 - summary.efficiency, color: "transparent" },
                ]}
              />
              <div className="min-w-60 flex-1">
                <h4 className="mb-2 text-base font-extrabold">Aproveitamento por Ação</h4>
                <ul className="flex flex-col gap-2.5">
                  {resultClassOrder.map((cls) => {
                    const meta = resultClassMeta[cls]
                    const pct = pctOf(summary.counts[cls])
                    return (
                      <li key={cls} className="grid grid-cols-[2rem_6.5rem_1fr_3rem] items-center gap-2">
                        <span
                          className="flex size-7 items-center justify-center rounded-full text-white"
                          style={{ background: meta.color }}
                        >
                          {RESULT_ICON[cls]}
                        </span>
                        <span className="truncate text-base font-semibold">{meta.plural}</span>
                        <span className="h-3 overflow-hidden rounded-full bg-[rgba(142,163,204,0.18)]">
                          <span
                            className="block h-full rounded-full"
                            style={{ width: `${pct}%`, background: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
                          />
                        </span>
                        <span className="text-right text-base font-bold tabular-nums">{pct}%</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Distribuição de Levantamentos"
              subtitle="Por posição de ataque"
              icon={<BarChart3 className="size-8" aria-hidden="true" />}
            >
              <div className="flex gap-2">
                <div className="flex h-44 flex-col justify-between pb-0 text-right text-[0.7rem] font-semibold text-[var(--atk-muted)]" aria-hidden="true">
                  {[100, 80, 60, 40, 20, 0].map((n) => (
                    <span key={n}>{n}%</span>
                  ))}
                </div>
                <ul className="flex flex-1 items-end justify-between gap-1">
                  {setPositions.map((pos, i) => {
                    const count = positionCounts[pos.value]
                    const pct = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0
                    const color = POSITION_COLORS[i % POSITION_COLORS.length]
                    return (
                      <li key={pos.value} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                        <div className="relative flex h-44 w-full items-end justify-center border-b border-[rgba(238,243,255,0.3)]">
                          <div className="absolute inset-x-0 top-0 h-full bg-[repeating-linear-gradient(0deg,transparent_0,transparent_calc(20%-1px),rgba(142,163,204,0.15)_calc(20%-1px),rgba(142,163,204,0.15)_20%)]" aria-hidden="true" />
                          <span
                            className="absolute left-1/2 -translate-x-1/2 text-center text-xs font-extrabold leading-tight"
                            style={{ bottom: `calc(${pct}% + 2px)` }}
                          >
                            {pct}%{count > 0 ? "" : <span className="block text-[0.65rem] font-semibold text-[var(--atk-muted)]">({count})</span>}
                          </span>
                          <div
                            className="relative w-3/4 max-w-12 rounded-t-md"
                            style={{
                              height: `${pct}%`,
                              background: `linear-gradient(180deg, ${color}, ${color}aa)`,
                              boxShadow: pct > 0 ? `0 0 14px ${color}77` : undefined,
                            }}
                          />
                        </div>
                        <span className="flex size-7 items-center justify-center rounded-full border border-[rgba(238,243,255,0.5)] text-[0.65rem] font-bold">
                          {pos.description}
                        </span>
                        <span className="w-full truncate text-center text-xs font-semibold">{pos.label}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </Panel>

            <Panel title="Tipos de Ataque" subtitle="Direção e variação do ataque" icon={<Volleyball className="size-8" aria-hidden="true" />}>
              <ul className="flex flex-col gap-2.5">
                {attackRows.map((row) => {
                  const count = typeCounts[row.value] ?? 0
                  const pct = pctOf(count)
                  const color = attackLineColors[row.value]
                  return (
                    <li key={row.value} className="grid grid-cols-[9rem_1fr_4.5rem] items-center gap-2">
                      <span className="flex items-center gap-2 text-sm font-bold">
                        <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-white" style={{ background: color }}>
                          {row.icon}
                        </span>
                        <span className="truncate">{row.label}</span>
                      </span>
                      <span className="h-3.5 overflow-hidden rounded-full bg-[rgba(142,163,204,0.18)]">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}, #ffc24a)` }}
                        />
                      </span>
                      <span className="text-right text-sm font-bold tabular-nums">
                        {pct}% <span className="text-[var(--atk-muted)]">({count})</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}
