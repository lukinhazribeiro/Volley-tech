"use client"

import { useState } from "react"
import useSWR from "swr"
import { TeamEditor } from "@/components/scout-action/team-editor"
import { createTeam, type TeamConfig } from "@/lib/video-scout/match"
import { presetToTeam } from "@/lib/video-scout/team-presets"
import { listTeamPresets, saveTeamPreset } from "@/lib/observe-volleyball/data"

export function MatchSetup({ onStart, onPreview, busy }: { onStart: (a: TeamConfig, b: TeamConfig) => void; onPreview: (a: TeamConfig, b: TeamConfig) => void; busy: boolean }) {
  const { data: presets, error, mutate } = useSWR("observe-presets", listTeamPresets)
  const [teams, setTeams] = useState(() => ({ A: createTeam("casa", "Equipe A"), B: createTeam("adversario", "Equipe B") }))
  const [selected, setSelected] = useState({ A: "", B: "" })
  const [editing, setEditing] = useState<"A" | "B" | null>(null)
  const [saving, setSaving] = useState<"A" | "B" | null>(null)
  const [notice, setNotice] = useState("")

  async function saveTeam(side: "A" | "B") {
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

  return <section className="panel flex flex-col gap-4 p-5">
    <div><h3 className="text-lg font-bold">Nova partida</h3><p className="muted mt-1 text-sm">Carregue equipes da biblioteca ou configure novas equipes. Você pode salvar cada uma para reutilizar em outros scouts.</p></div>
    {error && <p role="alert" className="text-sm">Não foi possível carregar as equipes salvas. {error.message}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    <div className="grid gap-3 sm:grid-cols-2">{(["A", "B"] as const).map(side => <div key={side} className="flex flex-col gap-3 rounded-lg border border-[var(--obs-border)] p-3">
      <h4 className="font-bold">Equipe {side}: {teams[side].name}</h4>
      <label className="flex flex-col gap-2 text-sm font-semibold">Carregar equipe salva
        <select className="field" value={selected[side]} onChange={e => {
          const id = e.target.value
          setSelected(current => ({ ...current, [side]: id }))
          const preset = presets?.find(p => p.id === id)
          if (preset) setTeams(current => ({ ...current, [side]: presetToTeam(preset, side === "A" ? "casa" : "adversario") }))
        }}><option value="">{presets ? "Selecione uma equipe" : "Carregando equipes..."}</option>{presets?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </label>
      {presets?.length === 0 && <p className="muted text-sm">Nenhuma equipe salva. Configure uma equipe e salve para usar depois.</p>}
      <p className="muted text-sm">{teams[side].players.length} atletas · {Object.values(teams[side].formation).filter(Boolean).length} em quadra</p>
      <div className="flex flex-wrap gap-2"><button type="button" className="button text-sm" onClick={() => setEditing(side)}>Configurar equipe</button><button type="button" className="button text-sm" disabled={!!saving || busy} onClick={() => void saveTeam(side)}>{saving === side ? "Salvando..." : "Salvar na biblioteca"}</button></div>
    </div>)}</div>
    <div className="flex flex-wrap gap-2"><button type="button" onClick={() => onStart(teams.A, teams.B)} disabled={busy || !teams.A.name.trim() || !teams.B.name.trim()} className="button primary">Criar partida</button><button type="button" onClick={() => onPreview(teams.A, teams.B)} disabled={busy} className="button">Experimentar painéis</button></div>
    <p className="muted text-sm">As equipes iniciais têm atletas genéricos: configure-as ou carregue equipes salvas antes de uma partida real. A partida é salva na sua conta; no modo de teste, os registros são temporários e não vão para o histórico.</p>
    {editing && <TeamEditor team={teams[editing]} title={`Configurar equipe ${editing}`} accent={editing === "A" ? "sky" : "orange"} onChange={patch => { setTeams(current => ({ ...current, [editing]: { ...current[editing], ...patch } })); setSelected(current => ({ ...current, [editing]: "" })) }} onClose={() => setEditing(null)} />}
  </section>
}
