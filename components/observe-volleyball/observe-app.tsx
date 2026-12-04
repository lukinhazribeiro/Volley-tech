"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft, Activity, Map, BarChart3 } from "lucide-react"
import { loadPresets, presetToTeam } from "@/lib/video-scout/team-presets"
import type { TeamConfig } from "@/lib/video-scout/match"
import { addRecord, createMatch, listMatches, listRecords, updateMatch, type NewRecord, type Side } from "@/lib/observe-volleyball/data"
import { ActionCollector } from "./action-collector"
import { SpatialCollector } from "./spatial-collector"
import { Monitor } from "./monitor"
import "./observe.css"

type Tab = "action" | "spatial" | "monitor"
export function ObserveApp() {
  const { data: matches, error: matchesError, mutate: refreshMatches } = useSWR("observe-matches", listMatches, { refreshInterval: 5000 })
  const { data: presets, error: presetsError } = useSWR("observe-presets", loadPresets)
  const [matchId, setMatchId] = useState("")
  const [a, setA] = useState("")
  const [b, setB] = useState("")
  const [setNumber, setSetNumber] = useState(1)
  const [tab, setTab] = useState<Tab>("action")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const { data: records, error: recordsError, mutate: refreshRecords } = useSWR(matchId ? ["observe-records", matchId] : null, ([, id]: [string, string]) => listRecords(id), { refreshInterval: 2500 })
  const match = matches?.find(m => m.id === matchId)
  async function start() {
    const presetA = presets?.find(p => p.id === a), presetB = presets?.find(p => p.id === b)
    if (!presetA || !presetB || a === b) return
    setBusy(true); setMessage("")
    try {
      const created = await createMatch(presetToTeam(presetA, "casa"), presetToTeam(presetB, "adversario"))
      await refreshMatches(current => [created, ...(current ?? [])], { revalidate: false })
      setMatchId(created.id); setSetNumber(1); setTab("action")
      void refreshMatches()
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível criar a partida.") } finally { setBusy(false) }
  }
  async function save(record: NewRecord) {
    setBusy(true); setMessage("")
    try { await addRecord(record) } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível salvar o registro."); setBusy(false); return false }
    try { await refreshRecords() } catch { setMessage("Registro salvo. Não foi possível atualizar a tela; ela tentará novamente.") }
    setBusy(false)
    return true
  }
  async function rotate(side: Side, team: TeamConfig) {
    if (!match) return
    setBusy(true); setMessage("")
    try { await updateMatch(match.id, side === "A" ? { team_a: team } : { team_b: team }); await refreshMatches() } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível atualizar a formação.") } finally { setBusy(false) }
  }
  async function finish() {
    if (!match || !window.confirm("Finalizar a partida e disponibilizá-la para importação no histórico?")) return
    setBusy(true); setMessage("")
    try { await updateMatch(match.id, { finished_at: new Date().toISOString() }); await refreshMatches(); setTab("monitor") } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível finalizar a partida.") } finally { setBusy(false) }
  }
  const error = message || matchesError?.message || presetsError?.message || recordsError?.message
  return <main className="observe font-sans"><header className="border-b border-[var(--obs-border)]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4"><div className="flex items-center gap-4"><Link href="/" aria-label="Voltar ao início" className="button"><ArrowLeft size={18} /></Link><div><p className="text-xs font-bold uppercase tracking-widest text-[var(--obs-accent)]">Volley Tech</p><h1 className="text-xl font-black uppercase italic tracking-tight">Observe Volleyball</h1></div></div><Link href="/volley-hub/historico" className="text-sm font-semibold text-[var(--obs-ink)] underline underline-offset-4">Histórico do Volley Hub</Link></div></header>
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6">{error && <div role="alert" className="rounded-lg border border-[var(--obs-accent)] p-3 text-sm">{error}</div>}
    {!match ? <><div><p className="text-sm font-bold uppercase tracking-widest text-[var(--obs-accent)]">Central de coleta</p><h2 className="mt-1 text-3xl font-black italic">Uma partida. Dois olhares.</h2><p className="muted mt-2 max-w-2xl text-sm leading-6">Registre ações e trajetórias em aparelhos diferentes. Os dados ficam na sua conta e as coletas são associadas por partida.</p></div><section className="panel flex flex-col gap-4 p-5"><h3 className="text-lg font-bold">Nova partida</h3><p className="muted text-sm">Selecione duas equipes da biblioteca compartilhada, com suas formações configuradas.</p><div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-2 text-sm font-semibold">Equipe A<select className="field" value={a} onChange={e => setA(e.target.value)}><option value="">Selecionar equipe</option>{presets?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="flex flex-col gap-2 text-sm font-semibold">Equipe B<select className="field" value={b} onChange={e => setB(e.target.value)}><option value="">Selecionar equipe</option>{presets?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>{presets && presets.length < 2 && <p className="muted text-sm">Cadastre ao menos duas equipes na biblioteca do Scout View IA ou Scout Action para começar.</p>}<button type="button" onClick={() => void start()} disabled={!a || !b || a === b || busy} className="button primary self-start">Criar partida</button>{a && a === b && <p className="muted text-sm">Escolha duas equipes diferentes.</p>}</section><section className="panel p-5"><h3 className="mb-3 text-lg font-bold">Partidas da sua conta</h3>{!matches ? <p className="muted text-sm">Carregando partidas...</p> : matches.length === 0 ? <p className="muted text-sm">Nenhuma partida criada ainda.</p> : <div className="flex flex-col gap-2">{matches.map(m => <button type="button" className="button flex items-center justify-between gap-3 text-left" key={m.id} onClick={() => { setMatchId(m.id); setTab(m.finished_at ? "monitor" : "action") }}><span>{m.team_a_name} × {m.team_b_name}<span className="muted block text-xs font-normal">{new Date(m.created_at).toLocaleDateString("pt-BR")} · {m.finished_at ? "Finalizada" : "Em andamento"}</span></span><span aria-hidden="true">→</span></button>)}</div>}</section></> : <><div className="panel flex flex-wrap items-center justify-between gap-3 p-4"><div><button type="button" className="muted mb-1 text-sm underline" onClick={() => { setMatchId(""); setMessage("") }}>Todas as partidas</button><h2 className="text-xl font-black">{match.team_a_name} <span className="muted">×</span> {match.team_b_name}</h2><p className="muted text-sm">{match.finished_at ? "Partida finalizada" : "Partida em andamento"} · dados salvos na conta</p></div><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm font-semibold">Set<select className="field w-auto" value={setNumber} onChange={e => setSetNumber(Number(e.target.value))}>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}</select></label>{!match.finished_at && <button type="button" className="button text-sm" disabled={busy} onClick={() => void finish()}>Finalizar partida</button>}</div></div><nav aria-label="Áreas da partida" className="flex flex-wrap gap-2">{([{ id: "action", label: "Coletor 1 · Ações", icon: Activity }, { id: "spatial", label: "Coletor 2 · Trajetórias", icon: Map }, { id: "monitor", label: "Acompanhamento", icon: BarChart3 }] as const).map(item => <button type="button" key={item.id} disabled={!!match.finished_at && item.id !== "monitor"} aria-current={tab === item.id ? "page" : undefined} onClick={() => setTab(item.id)} className={`button flex items-center gap-2 text-sm ${tab === item.id ? "active" : ""}`}><item.icon size={16} />{item.label}</button>)}</nav>{tab === "action" && !match.finished_at && <ActionCollector key={match.id} match={match} setNumber={setNumber} save={save} rotate={rotate} busy={busy} />}{tab === "spatial" && !match.finished_at && <SpatialCollector key={match.id} match={match} setNumber={setNumber} save={save} busy={busy} />}{(tab === "monitor" || match.finished_at) && (records ? <Monitor match={match} records={records} /> : <p className="muted">Carregando registros...</p>)}</>}
    </div></main>
}
