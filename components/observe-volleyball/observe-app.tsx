"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft, Activity, Map, BarChart3 } from "lucide-react"
import type { TeamConfig } from "@/lib/video-scout/match"
import { addRecord, createMatch, deleteAction, listMatches, listRecords, updateMatch, type NewRecord, type ObserveMatch, type ObserveRecord, type Side } from "@/lib/observe-volleyball/data"
import { MatchSetup } from "./match-setup"
import { ActionCollector } from "./action-collector"
import { SpatialCollector } from "./spatial-collector"
import { Monitor } from "./monitor"
import { appendPairedRecord } from "@/lib/observe-volleyball/pair-records"
import "./observe.css"

type Tab = "action" | "spatial" | "monitor"
export function ObserveApp() {
  const { data: matches, error: matchesError, mutate: refreshMatches } = useSWR("observe-matches", listMatches, { refreshInterval: 5000 })
  const [matchId, setMatchId] = useState("")
  const [previewMatch, setPreviewMatch] = useState<ObserveMatch | null>(null)
  const [previewRecords, setPreviewRecords] = useState<ObserveRecord[]>([])
  const [setNumber, setSetNumber] = useState(1)
  const [tab, setTab] = useState<Tab>("action")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const { data: records, error: recordsError, mutate: refreshRecords } = useSWR(matchId ? ["observe-records", matchId] : null, ([, id]: [string, string]) => listRecords(id), { refreshInterval: 2500 })
  const match = previewMatch ?? matches?.find(m => m.id === matchId)
  function preview(teamA: TeamConfig, teamB: TeamConfig) {
    setMatchId(""); setPreviewRecords([]); setMessage(""); setSetNumber(1); setTab("action")
    setPreviewMatch({ id: "preview", user_id: "", team_a_name: teamA.name, team_b_name: teamB.name, team_a: teamA, team_b: teamB, created_at: new Date().toISOString(), finished_at: null })
  }
  async function start(teamA: TeamConfig, teamB: TeamConfig) {
    setBusy(true); setMessage("")
    try {
      const created = await createMatch({ ...teamA, name: teamA.name.trim() }, { ...teamB, name: teamB.name.trim() })
      await refreshMatches(current => [created, ...(current ?? [])], { revalidate: false })
      setMatchId(created.id); setSetNumber(1); setTab("action")
      void refreshMatches()
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível criar a partida.") } finally { setBusy(false) }
  }
  async function save(record: NewRecord) {
    if (previewMatch) {
      setPreviewRecords(current => {
        const item: ObserveRecord = { ...record, id: crypto.randomUUID(), user_id: "", linked_action_id: null, created_at: new Date().toISOString() }
        return appendPairedRecord(current, item)
      })
      return true
    }
    setBusy(true); setMessage("")
    try { await addRecord(record) } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível salvar o registro."); setBusy(false); return false }
    try { await refreshRecords() } catch { setMessage("Registro salvo. Não foi possível atualizar a tela; ela tentará novamente.") }
    setBusy(false)
    return true
  }
  async function rotate(side: Side, team: TeamConfig) {
    if (!match) return
    if (previewMatch) { setPreviewMatch({ ...previewMatch, ...(side === "A" ? { team_a: team } : { team_b: team }) }); return }
    setBusy(true); setMessage("")
    try { await updateMatch(match.id, side === "A" ? { team_a: team } : { team_b: team }); await refreshMatches() } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível atualizar a formação.") } finally { setBusy(false) }
  }
  async function undoAction() {
    if (!match || match.finished_at || busy) return
    setBusy(true); setMessage("")
    try {
      const current = previewMatch ? previewRecords : await listRecords(match.id)
      const last = current.filter(r => r.collector === "action" && r.set_number === setNumber).at(-1)
      if (!last) { setMessage("Não há ações para desfazer neste set."); return }
      if (!window.confirm(`Desfazer ${last.skill} (${last.result}) de ${last.player_name ?? "equipe"}? Uma trajetória associada ficará pendente.`)) return
      if (previewMatch) setPreviewRecords(rows => rows.filter(r => r.id !== last.id).map(r => r.linked_action_id === last.id ? { ...r, linked_action_id: null } : r))
      else { await deleteAction(match.id, last.id); await refreshRecords() }
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível desfazer a ação.") } finally { setBusy(false) }
  }
  async function finish() {
    if (!match || !window.confirm("Finalizar a partida e disponibilizá-la para importação no histórico?")) return
    setBusy(true); setMessage("")
    try { await updateMatch(match.id, { finished_at: new Date().toISOString() }); await refreshMatches(); setTab("monitor") } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível finalizar a partida.") } finally { setBusy(false) }
  }
  const error = message || (!previewMatch && (matchesError?.message || recordsError?.message))
  return <main className="observe font-sans"><header className="border-b border-[var(--obs-border)]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4"><div className="flex items-center gap-4"><Link href="/" aria-label="Voltar ao início" className="button"><ArrowLeft size={18} /></Link><div><p className="text-xs font-bold uppercase tracking-widest text-[var(--obs-accent)]">Volley Tech</p><h1 className="text-xl font-black uppercase italic tracking-tight">Observe Volleyball</h1></div></div><Link href="/volley-hub/historico" className="text-sm font-semibold text-[var(--obs-ink)] underline underline-offset-4">Histórico do Volley Hub</Link></div></header>
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6">{error && <div role="alert" className="rounded-lg border border-[var(--obs-accent)] p-3 text-sm">{error}</div>}
    {!match ? <><div><p className="text-sm font-bold uppercase tracking-widest text-[var(--obs-accent)]">Central de coleta</p><h2 className="mt-1 text-3xl font-black italic">Uma partida. Dois olhares.</h2><p className="muted mt-2 max-w-2xl text-sm leading-6">Registre ações e trajetórias em aparelhos diferentes. Os dados ficam na sua conta e as coletas são associadas por partida.</p></div><MatchSetup onStart={(teamA, teamB) => void start(teamA, teamB)} onPreview={preview} busy={busy} /><section className="panel p-5"><h3 className="mb-3 text-lg font-bold">Partidas da sua conta</h3>{!matches ? <p className="muted text-sm">Carregando partidas...</p> : matches.length === 0 ? <p className="muted text-sm">Nenhuma partida criada ainda.</p> : <div className="flex flex-col gap-2">{matches.map(m => <button type="button" className="button flex items-center justify-between gap-3 text-left" key={m.id} onClick={() => { setMatchId(m.id); setTab(m.finished_at ? "monitor" : "action") }}><span>{m.team_a_name} × {m.team_b_name}<span className="muted block text-xs font-normal">{new Date(m.created_at).toLocaleDateString("pt-BR")} · {m.finished_at ? "Finalizada" : "Em andamento"}</span></span><span aria-hidden="true">→</span></button>)}</div>}</section></> : <><div className="panel flex flex-wrap items-center justify-between gap-3 p-4"><div><button type="button" className="muted mb-1 text-sm underline" onClick={() => { setMatchId(""); setPreviewMatch(null); setPreviewRecords([]); setMessage("") }}>Todas as partidas</button><h2 className="text-xl font-black">{match.team_a_name} <span className="muted">×</span> {match.team_b_name}</h2><p className="muted text-sm">{previewMatch ? "Modo de teste · registros temporários, não salvos" : `${match.finished_at ? "Partida finalizada" : "Partida em andamento"} · dados salvos na conta`}</p></div><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm font-semibold">Set<select className="field w-auto" value={setNumber} onChange={e => setSetNumber(Number(e.target.value))}>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}</select></label>{!match.finished_at && tab === "action" && <button type="button" className="button text-sm" disabled={busy} onClick={() => void undoAction()}>Desfazer última ação</button>}{!match.finished_at && !previewMatch && <button type="button" className="button text-sm" disabled={busy} onClick={() => void finish()}>Finalizar partida</button>}</div></div><nav aria-label="Áreas da partida" className="flex flex-wrap gap-2">{([{ id: "action", label: "Coletor 1 · Ações", icon: Activity }, { id: "spatial", label: "Coletor 2 · Trajetórias", icon: Map }, { id: "monitor", label: "Acompanhamento", icon: BarChart3 }] as const).map(item => <button type="button" key={item.id} disabled={!!match.finished_at && item.id !== "monitor"} aria-current={tab === item.id ? "page" : undefined} onClick={() => setTab(item.id)} className={`button flex items-center gap-2 text-sm ${tab === item.id ? "active" : ""}`}><item.icon size={16} />{item.label}</button>)}</nav>{tab === "action" && !match.finished_at && <ActionCollector key={match.id} match={match} setNumber={setNumber} save={save} rotate={rotate} busy={busy} records={previewMatch ? previewRecords : (records ?? [])} />}{tab === "spatial" && !match.finished_at && <SpatialCollector key={match.id} match={match} setNumber={setNumber} save={save} busy={busy} records={previewMatch ? previewRecords : (records ?? [])} />}{(tab === "monitor" || match.finished_at) && (previewMatch ? <Monitor match={match} records={previewRecords} /> : records ? <Monitor match={match} records={records} /> : <p className="muted">Carregando registros...</p>)}</>}
    </div></main>
}
