"use client"

import { useState } from "react"
import useSWR from "swr"
import { Check, ChevronRight, FlaskConical, Minus, Play, Plus, Save, Settings2, Users } from "lucide-react"
import { TeamEditor } from "@/components/scout-action/team-editor"
import { createTeam, type TeamConfig } from "@/lib/video-scout/match"
import { presetToTeam } from "@/lib/video-scout/team-presets"
import { listTeamPresets, saveTeamPreset } from "@/lib/observe-volleyball/data"
import { clampSetLimit, defaultSetTargets, MAX_SETS, MIN_SETS, type SetSettings } from "@/lib/observe-volleyball/sets"

type Side = "A" | "B"
const SIDE_TONE: Record<Side, "blue" | "orange"> = { A: "blue", B: "orange" }
const LIMITS = Array.from({ length: MAX_SETS - MIN_SETS + 1 }, (_, i) => MIN_SETS + i)

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "?"
const formatLabel = (limit: number) => (limit % 2 === 1 ? `Melhor de ${limit}` : `${limit} sets`)

function StepTitle({ n, title, hint }: { n: number; title: string; hint: string }) {
  return <div className="flex items-center gap-3"><span className="obs-step-number" aria-hidden="true">{n}</span><div><h3 className="text-lg font-black uppercase italic tracking-tight">{title}</h3><p className="muted text-sm">{hint}</p></div></div>
}

export function MatchSetup({ onStart, onPreview, busy }: { onStart: (a: TeamConfig, b: TeamConfig, sets: SetSettings) => void; onPreview: (a: TeamConfig, b: TeamConfig, sets: SetSettings) => void; busy: boolean }) {
  const [setLimit, setSetLimit] = useState(MAX_SETS)
  const [targets, setTargets] = useState(() => defaultSetTargets(MAX_SETS))
  const sets: SetSettings = { set_limit: setLimit, set_targets: targets }
  const { data: presets, error, mutate } = useSWR("observe-presets", listTeamPresets)
  const [teams, setTeams] = useState(() => ({ A: createTeam("casa", "Equipe A"), B: createTeam("adversario", "Equipe B") }))
  const [selected, setSelected] = useState({ A: "", B: "" })
  const [editing, setEditing] = useState<Side | null>(null)
  const [saving, setSaving] = useState<Side | null>(null)
  const [notice, setNotice] = useState("")

  function loadPreset(side: Side, id: string) {
    setSelected(current => ({ ...current, [side]: id }))
    const preset = presets?.find(p => p.id === id)
    if (preset) setTeams(current => ({ ...current, [side]: presetToTeam(preset, side === "A" ? "casa" : "adversario") }))
  }

  async function saveTeam(side: Side) {
    const team = teams[side]
    if (!team.name.trim()) { setNotice("Informe o nome da equipe antes de salvá-la."); return }
    setSaving(side); setNotice("")
    try {
      await saveTeamPreset(team)
      await mutate()
      setNotice(`Equipe ${team.name.trim()} salva na biblioteca compartilhada.`)
    } catch (e) { setNotice(e instanceof Error ? e.message : "Não foi possível salvar a equipe.") }
    finally { setSaving(null) }
  }

  function changeLimit(limit: number) {
    const next = clampSetLimit(limit)
    setSetLimit(next); setTargets(defaultSetTargets(next))
  }

  function changeTarget(index: number, value: number) {
    const clamped = Math.min(50, Math.max(5, Math.round(value) || 25))
    setTargets(current => current.map((t, i) => (i === index ? clamped : t)))
  }

  const canStart = !busy && !!teams.A.name.trim() && !!teams.B.name.trim()
  const summary = targets.slice(0, setLimit).join(" · ")

  return <section className="flex flex-col gap-5">
    {error && <p role="alert" className="panel p-3 text-sm">Não foi possível carregar as equipes salvas. {error.message}</p>}
    {notice && <p role="status" className="obs-notice">{notice}</p>}

    <div className="panel flex flex-col gap-4 p-5">
      <StepTitle n={1} title="Equipes" hint="Carregue uma equipe salva ou configure o elenco e a formação." />
      <div className="grid gap-4 md:grid-cols-2">{(["A", "B"] as const).map(side => {
        const team = teams[side]
        const inCourt = Object.values(team.formation).filter(Boolean).length
        const tone = SIDE_TONE[side]
        return <article key={side} className={`obs-team-card ${tone}`}>
          <div className="flex items-center gap-3">
            <span className={`obs-avatar ${tone}`} aria-hidden="true">{initials(team.name)}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-widest muted">{side === "A" ? "Mandante" : "Visitante"}</p>
              <h4 className="truncate text-xl font-black italic">{team.name || "Sem nome"}</h4>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="obs-chip"><Users size={14} aria-hidden="true" />{team.players.length} atletas</span>
            <span className="obs-chip">{inCourt} em quadra</span>
            {selected[side] && <span className="obs-chip on"><Check size={14} aria-hidden="true" />Da biblioteca</span>}
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">Carregar equipe salva</p>
            {!presets ? <p className="muted text-sm">Carregando equipes...</p> : presets.length === 0 ? <p className="muted text-sm">Nenhuma equipe salva. Configure e salve para reutilizar depois.</p> : <div className="flex flex-wrap gap-2" role="group" aria-label={`Equipes salvas para a equipe ${side}`}>{presets.map(p => <button key={p.id} type="button" aria-pressed={selected[side] === p.id} className={`obs-choice ${selected[side] === p.id ? "on" : ""}`} onClick={() => loadPreset(side, p.id)}>{p.name}</button>)}</div>}
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            <button type="button" className="button flex items-center gap-2 text-sm" onClick={() => setEditing(side)}><Settings2 size={16} aria-hidden="true" />Configurar equipe</button>
            <button type="button" className="button flex items-center gap-2 text-sm" disabled={!!saving || busy} onClick={() => void saveTeam(side)}><Save size={16} aria-hidden="true" />{saving === side ? "Salvando..." : "Salvar na biblioteca"}</button>
          </div>
        </article>
      })}</div>
    </div>

    <div className="panel flex flex-col gap-4 p-5">
      <StepTitle n={2} title="Formato do jogo" hint="Escolha quantos sets e os pontos de cada um." />
      <div role="radiogroup" aria-label="Máximo de sets" className="grid grid-cols-2 gap-2 sm:grid-cols-4">{LIMITS.map(n => <button key={n} type="button" role="radio" aria-checked={setLimit === n} className={`obs-format ${setLimit === n ? "on" : ""}`} onClick={() => changeLimit(n)}><strong>{n}</strong><span>{formatLabel(n)}</span></button>)}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: setLimit }, (_, i) => <div key={i} className="obs-target">
        <span className="text-xs font-bold uppercase tracking-widest muted">Set {i + 1}{i === setLimit - 1 && setLimit >= 3 ? " · decisivo" : ""}</span>
        <div className="mt-2 flex items-center justify-between gap-2">
          <button type="button" aria-label={`Diminuir pontos do set ${i + 1}`} className="obs-step-btn" onClick={() => changeTarget(i, targets[i] - 1)}><Minus size={16} aria-hidden="true" /></button>
          <label className="flex flex-col items-center"><span className="sr-only">Pontos do set {i + 1}</span><input type="number" inputMode="numeric" min={5} max={50} className="obs-target-input" value={targets[i]} onChange={e => changeTarget(i, Number(e.target.value))} /><span className="muted text-xs">pontos</span></label>
          <button type="button" aria-label={`Aumentar pontos do set ${i + 1}`} className="obs-step-btn" onClick={() => changeTarget(i, targets[i] + 1)}><Plus size={16} aria-hidden="true" /></button>
        </div>
      </div>)}</div>
      <p className="muted text-sm">Padrão: sets de 25 pontos e set decisivo de 15. O set só fecha com 2 pontos de diferença.</p>
    </div>

    <div className="panel obs-start flex flex-col gap-4 p-5">
      <StepTitle n={3} title="Iniciar" hint="Confira o resumo e comece a coleta." />
      <div className="obs-versus" aria-label="Resumo da partida">
        <span className="obs-versus-team blue">{teams.A.name || "Equipe A"}</span>
        <span className="obs-versus-x" aria-hidden="true">×</span>
        <span className="obs-versus-team orange">{teams.B.name || "Equipe B"}</span>
      </div>
      <p className="text-center text-sm font-semibold">{formatLabel(setLimit)} · {summary} pontos</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => onStart(teams.A, teams.B, sets)} disabled={!canStart} className="button primary obs-cta flex items-center gap-2"><Play size={18} aria-hidden="true" />{busy ? "Criando..." : "Criar partida"}<ChevronRight size={18} aria-hidden="true" /></button>
        <button type="button" onClick={() => onPreview(teams.A, teams.B, sets)} disabled={busy} className="button flex items-center gap-2"><FlaskConical size={16} aria-hidden="true" />Experimentar painéis</button>
      </div>
      <p className="muted text-center text-sm">As equipes iniciais têm atletas genéricos: configure-as ou carregue equipes salvas antes de uma partida real. A partida é salva na sua conta; no modo de teste, os registros são temporários e não vão para o histórico.</p>
    </div>

    {editing && <TeamEditor team={teams[editing]} title={`Configurar equipe ${editing}`} accent={editing === "A" ? "sky" : "orange"} onChange={patch => { setTeams(current => ({ ...current, [editing]: { ...current[editing], ...patch } })); setSelected(current => ({ ...current, [editing]: "" })) }} onClose={() => setEditing(null)} />}
  </section>
}
