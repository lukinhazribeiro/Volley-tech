"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { ArrowLeft, Activity, Map, BarChart3 } from "lucide-react"
import { rotateTeamClockwise, type TeamConfig } from "@/lib/video-scout/match"
import { reconcileSettings, serveGainedBy } from "@/lib/observe-volleyball/lineup"
import { addRecord, applyRecordFixes, createMatch, deleteAction, deleteMatch, deleteSpatial, listMatches, listRecords, saveMatchWithRecords, updateMatch, type NewRecord, type ObserveMatch, type ObserveRecord, type Side } from "@/lib/observe-volleyball/data"
import { MatchSetup } from "./match-setup"
import { SavedMatches } from "./saved-matches"
import { SimpleCollector } from "./simple-collector"
import { ActionCollector } from "./action-collector"
import { SpatialCollector } from "./spatial-collector"
import { Monitor } from "./monitor"
import { appendPairedRecord } from "@/lib/observe-volleyball/pair-records"
import { adjustmentFor, matchScore } from "@/lib/observe-volleyball/scoring"
import { ScoreEditor } from "./score-editor"
import { DeviceBar } from "./device-bar"
import { useDeviceSession } from "./use-device-session"
import { allowedTabs, canControlMatch, type DeviceRole } from "@/lib/observe-volleyball/devices"
import { useConfirm } from "./confirm-dialog"
import { closeSetChanges, reopenSetChanges, setsWon, setTarget, setWinner, type SetSettings } from "@/lib/observe-volleyball/sets"
import "./observe.css"

function flashClickedButton(event: React.PointerEvent<HTMLElement>) {
  const button = (event.target as HTMLElement).closest<HTMLElement>("button, .button, [role='button']")
  if (!button || (button as HTMLButtonElement).disabled) return
  const rect = button.getBoundingClientRect()
  const flash = document.createElement("span")
  flash.className = "obs-flash"
  flash.setAttribute("aria-hidden", "true")
  Object.assign(flash.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: getComputedStyle(button).borderRadius })
  document.body.appendChild(flash)
  flash.addEventListener("animationend", () => flash.remove(), { once: true })
}

type Tab = "action" | "spatial" | "monitor"
const attemptedFixes = new Set<string>()
const rotateTeamBack = (team: TeamConfig) => Array.from({ length: 5 }).reduce<TeamConfig>(current => rotateTeamClockwise(current), team)

export function ObserveApp() {
  const [initialServers, setInitialServers] = useState<Record<number, Side>>({})
  const liveRef = useRef(false)
  const roleRef = useRef<DeviceRole | null>(null)
  const { data: matches, error: matchesError, mutate: refreshMatches } = useSWR("observe-matches", listMatches, { refreshInterval: () => (liveRef.current ? 20000 : 5000) })
  const [matchId, setMatchId] = useState("")
  const [previewMatch, setPreviewMatch] = useState<ObserveMatch | null>(null)
  const [previewRecords, setPreviewRecords] = useState<ObserveRecord[]>([])
  const [setNumber, setSetNumber] = useState(1)
  const [chosenTab, setTab] = useState<Tab>("action")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  async function loadRecords(id: string) {
    const rows = await listRecords(id)
    const owner = matches?.find(m => m.id === id)
    if (!owner) return rows
    const { fixes } = reconcileSettings(rows, owner)
    const pending = canControlMatch(roleRef.current) ? fixes.filter(fix => !attemptedFixes.has(fix.id)) : []
    if (pending.length) {
      pending.forEach(fix => attemptedFixes.add(fix.id))
      await applyRecordFixes(pending).catch(() => undefined)
    }
    return rows
  }
  const { data: rawRecords, error: recordsError, mutate: refreshRecords } = useSWR(matchId ? ["observe-records", matchId] : null, ([, id]: [string, string]) => loadRecords(id), { refreshInterval: () => (liveRef.current ? 15000 : 2500) })
  const match = previewMatch ?? matches?.find(m => m.id === matchId)
  const records = useMemo(() => (rawRecords && match ? reconcileSettings(rawRecords, match).records : rawRecords), [rawRecords, match])
  const session = useDeviceSession({ matchId: previewMatch || !matchId ? null : matchId, onRemoteChange: () => { void refreshRecords(); void refreshMatches() } })
  const { role } = session
  const canControl = canControlMatch(role)
  const tabs = allowedTabs(role)
  const tab = tabs.includes(chosenTab) ? chosenTab : tabs[0]
  useEffect(() => { liveRef.current = session.live; roleRef.current = role })
  const followedSet = useRef("")
  useEffect(() => {
    if (!match || previewMatch || !role || role === "coletor_1") return
    const key = `${match.id}:${match.current_set}`
    if (followedSet.current === key) return
    followedSet.current = key
    setSetNumber(match.current_set)
  }, [match, previewMatch, role])
  const setClosed = !!match?.closed_sets.includes(setNumber)
  const [editingScore, setEditingScore] = useState(false)
  const [simpleMode, setSimpleMode] = useState(false)
  const [deletingId, setDeletingId] = useState("")
  const { confirm, dialog } = useConfirm()
  async function removeMatch(target: ObserveMatch) {
    if (deletingId || !(await confirm({ tone: "danger", title: "Excluir partida?", message: `${target.team_a_name} × ${target.team_b_name}. Todos os registros dela serão apagados e isso não pode ser desfeito.`, confirmLabel: "Excluir" }))) return
    setDeletingId(target.id); setMessage("")
    try {
      await deleteMatch(target.id)
      await refreshMatches(current => (current ?? []).filter(m => m.id !== target.id), { revalidate: false })
      void refreshMatches()
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível excluir a partida.") } finally { setDeletingId("") }
  }
  async function savePreview() {
    if (!previewMatch || busy) return
    setBusy(true); setMessage("")
    try {
      const created = await saveMatchWithRecords(previewMatch, previewRecords)
      await refreshMatches(current => [created, ...(current ?? [])], { revalidate: false })
      setPreviewMatch(null); setPreviewRecords([]); setMatchId(created.id); setSetNumber(created.current_set)
      void refreshMatches()
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível salvar a partida de teste.") } finally { setBusy(false) }
  }
  function preview(teamA: TeamConfig, teamB: TeamConfig, sets: SetSettings) {
    setMatchId(""); setPreviewRecords([]); setMessage(""); setSetNumber(1); setTab("action")
    setPreviewMatch({ id: "preview", user_id: "", team_a_name: teamA.name, team_b_name: teamB.name, team_a: teamA, team_b: teamB, created_at: new Date().toISOString(), finished_at: null, ...sets, current_set: 1, closed_sets: [], score_adjustments: {} })
  }
  async function start(teamA: TeamConfig, teamB: TeamConfig, sets: SetSettings) {
    setBusy(true); setMessage("")
    try {
      const created = await createMatch({ ...teamA, name: teamA.name.trim() }, { ...teamB, name: teamB.name.trim() }, sets)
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
    if (!match || match.finished_at || busy || setClosed) return
    setBusy(true); setMessage("")
    try {
      const current = previewMatch ? previewRecords : await listRecords(match.id)
      const last = current.filter(r => r.collector === "action" && r.set_number === setNumber).at(-1)
      if (!last) { setMessage("Não há ações para desfazer neste set."); return }
      if (!(await confirm({ tone: "undo", title: "Desfazer último registro?", message: `${last.skill} (${last.result}) de ${last.player_name ?? "equipe"}. Uma trajetória associada ficará pendente.`, confirmLabel: "Desfazer" }))) return
      const regained = serveGainedBy(current.filter(r => r.id !== last.id), current, setNumber, initialServers[setNumber] ?? "A")
      const back = regained ? (regained === "A" ? { team_a: rotateTeamBack(match.team_a) } : { team_b: rotateTeamBack(match.team_b) }) : null
      if (previewMatch) {
        setPreviewRecords(rows => rows.filter(r => r.id !== last.id).map(r => r.linked_action_id === last.id ? { ...r, linked_action_id: null } : r))
        if (back) setPreviewMatch({ ...previewMatch, ...back })
      } else {
        await deleteAction(match.id, last.id)
        if (back) await updateMatch(match.id, back)
        await refreshRecords()
        if (back) await refreshMatches()
      }
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível desfazer a ação.") } finally { setBusy(false) }
  }
  async function replaceLastAction(record: NewRecord) {
    if (!match || match.finished_at || busy || setClosed) return false
    setBusy(true); setMessage("")
    try {
      const current = previewMatch ? previewRecords : await listRecords(match.id)
      const last = current.filter(r => r.collector === "action" && r.set_number === setNumber).at(-1)
      if (!last) return false
      if (previewMatch) {
        setPreviewRecords(rows => {
          const rest = rows.filter(r => r.id !== last.id).map(r => r.linked_action_id === last.id ? { ...r, linked_action_id: null } : r)
          const item: ObserveRecord = { ...record, id: crypto.randomUUID(), user_id: "", linked_action_id: null, created_at: new Date().toISOString() }
          return appendPairedRecord(rest, item)
        })
      } else {
        await deleteAction(match.id, last.id)
        await addRecord(record)
        await refreshRecords()
      }
      return true
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível corrigir o registro."); return false } finally { setBusy(false) }
  }
  async function undoSpatial(id: string) {
    if (!match || match.finished_at || busy || setClosed) return
    if (previewMatch) { setPreviewRecords(rows => rows.filter(r => r.id !== id)); return }
    setBusy(true); setMessage("")
    try {
      await deleteSpatial(match.id, id)
      await refreshRecords()
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível desfazer a trajetória.") } finally { setBusy(false) }
  }
  async function saveScore(desired: Record<Side, number> | null) {
    if (!match || match.finished_at || busy || setClosed) return
    const rows = previewMatch ? previewRecords : (records ?? [])
    const next = { ...match.score_adjustments }
    if (desired) next[String(setNumber)] = adjustmentFor(rows, setNumber, desired)
    else delete next[String(setNumber)]
    setBusy(true); setMessage("")
    try {
      if (previewMatch) setPreviewMatch({ ...previewMatch, score_adjustments: next })
      else { await updateMatch(match.id, { score_adjustments: next }); await refreshMatches() }
      setEditingScore(false)
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível salvar o placar.") } finally { setBusy(false) }
  }
  function changeSet(next: number) {
    setEditingScore(false)
    setSetNumber(next)
    if (!match || previewMatch || !canControl || match.finished_at || match.current_set === next) return
    updateMatch(match.id, { current_set: next }).then(() => refreshMatches()).catch(e => setMessage(e instanceof Error ? e.message : "Não foi possível salvar o set atual."))
  }
  async function closeSet() {
    if (!match || match.finished_at || busy || setClosed) return
    const rows = previewMatch ? previewRecords : (records ?? [])
    const score = matchScore(rows, setNumber, match.score_adjustments)
    const target = setTarget(match.set_targets, setNumber)
    const summary = `Set ${setNumber}: ${match.team_a_name} ${score.A} × ${score.B} ${match.team_b_name}.`
    const question = setWinner(score, target) ? summary : `${summary} O set ainda não atingiu ${target} pontos com 2 de diferença. Encerrar mesmo assim?`
    if (!(await confirm({ title: `Encerrar o set ${setNumber}?`, message: question, confirmLabel: "Encerrar set" }))) return
    const changes = closeSetChanges(match, setNumber)
    setBusy(true); setMessage("")
    try {
      if (previewMatch) setPreviewMatch({ ...previewMatch, ...changes })
      else { await updateMatch(match.id, changes); await refreshMatches() }
      setSetNumber(changes.current_set)
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível encerrar o set."); setBusy(false); return }
    setBusy(false)
    if (previewMatch) return
    const won = setsWon(changes.closed_sets, n => matchScore(rows, n, match.score_adjustments))
    const needed = Math.floor(match.set_limit / 2) + 1
    const decided = won.A >= needed || won.B >= needed || setNumber >= match.set_limit
    if (decided && await confirm({ title: "Finalizar a partida?", message: `Sets vencidos: ${match.team_a_name} ${won.A} × ${won.B} ${match.team_b_name}. Ela ficará disponível no histórico.`, confirmLabel: "Finalizar" })) await finish(true)
  }
  async function reopenSet() {
    if (!match || match.finished_at || busy || !setClosed) return
    if (!(await confirm({ title: `Reabrir o set ${setNumber}?`, message: "O set voltará a aceitar novos registros.", confirmLabel: "Reabrir" }))) return
    const changes = reopenSetChanges(match, setNumber)
    setBusy(true); setMessage("")
    try {
      if (previewMatch) setPreviewMatch({ ...previewMatch, ...changes })
      else { await updateMatch(match.id, changes); await refreshMatches() }
    } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível reabrir o set.") } finally { setBusy(false) }
  }
  async function finish(skipConfirm = false) {
    if (!match || previewMatch) return
    if (!skipConfirm && !(await confirm({ title: "Finalizar a partida?", message: "Ela ficará disponível para importação no histórico.", confirmLabel: "Finalizar" }))) return
    const hasOpenSetRecords = (records ?? []).some(r => r.set_number === setNumber) && !match.closed_sets.includes(setNumber)
    const closed_sets = hasOpenSetRecords ? closeSetChanges(match, setNumber).closed_sets : match.closed_sets
    setBusy(true); setMessage("")
    try { await updateMatch(match.id, { finished_at: new Date().toISOString(), closed_sets }); await refreshMatches(); setTab("monitor") } catch (e) { setMessage(e instanceof Error ? e.message : "Não foi possível finalizar a partida.") } finally { setBusy(false) }
  }
  const error = message || (!previewMatch && (matchesError?.message || recordsError?.message))
  return <main className="observe font-sans" onPointerDown={flashClickedButton}><header className="border-b border-[var(--obs-border)]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4"><div className="flex items-center gap-4"><Link href="/" aria-label="Voltar ao início" className="button"><ArrowLeft size={18} /></Link><div className="obs-brand"><img src="/images/observe-volleyball-mark.jpg" alt="" width={78} height={52} /><div><p className="text-xs font-bold uppercase tracking-widest text-[var(--obs-accent)]">Volley Tech</p><h1 className="text-xl font-black uppercase italic tracking-tight">Observe Volleyball</h1></div></div></div><Link href="/volley-hub/historico" className="text-sm font-semibold text-[var(--obs-ink)] underline underline-offset-4">Histórico do Volley Hub</Link></div></header>
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6">{error && <div role="alert" className="rounded-lg border border-[var(--obs-accent)] p-3 text-sm">{error}</div>}
    {!match ? <><div className="obs-hero"><div className="obs-hero-text"><p className="text-sm font-bold uppercase tracking-widest text-[var(--obs-accent)]">Central de coleta</p><h2 className="mt-1 text-3xl font-black italic">Uma partida. Dois olhares.</h2><p className="muted mt-2 max-w-xl text-sm leading-6">Registre ações e trajetórias em aparelhos diferentes. Os dados ficam na sua conta e as coletas são associadas por partida.</p><div className="obs-hero-stats text-xs font-bold"><span className="obs-chip">Ações</span><span className="obs-chip">Trajetórias</span><span className="obs-chip">Relatório em PDF</span></div></div><img src="/images/observe-volleyball-cover.jpg" alt="Logotipo Observe Volleyball" width={1200} height={800} /></div><SavedMatches matches={matches} deletingId={deletingId} onOpen={m => { setMatchId(m.id); setSetNumber(m.current_set); setTab(m.finished_at ? "monitor" : "action") }} onDelete={m => void removeMatch(m)} /><MatchSetup onStart={(teamA, teamB, sets) => void start(teamA, teamB, sets)} onPreview={preview} busy={busy} /></> : <><div className="panel flex flex-wrap items-center justify-between gap-3 p-4"><div><button type="button" className="muted mb-1 text-sm underline" onClick={() => { setMatchId(""); setPreviewMatch(null); setPreviewRecords([]); setMessage("") }}>Todas as partidas</button><h2 className="text-xl font-black">{match.team_a_name} <span className="muted">×</span> {match.team_b_name}</h2><p className="muted text-sm">{previewMatch ? "Modo de teste · registros temporários, não salvos" : `${match.finished_at ? "Partida finalizada" : "Partida em andamento"} · dados salvos na conta`}</p></div><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-sm font-semibold">Set<select className="field w-auto" value={setNumber} disabled={role === "coletor_2"} onChange={e => changeSet(Number(e.target.value))}>{Array.from({ length: match.set_limit }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}{match.closed_sets.includes(n) ? " · encerrado" : ""}</option>)}</select><span className="muted text-xs font-normal">até {setTarget(match.set_targets, setNumber)} pts</span></label>{!match.finished_at && tab === "action" && <button type="button" className="button text-sm" disabled={busy || setClosed} onClick={() => void undoAction()}>Desfazer última ação</button>}{!match.finished_at && canControl && <button type="button" className="button text-sm" aria-expanded={editingScore} disabled={busy || setClosed} onClick={() => setEditingScore(open => !open)}>Editar placar</button>}{!match.finished_at && canControl && (setClosed ? <button type="button" className="button text-sm" disabled={busy} onClick={() => void reopenSet()}>Reabrir set</button> : <button type="button" className="button text-sm" disabled={busy} onClick={() => void closeSet()}>Encerrar set</button>)}{!match.finished_at && canControl && !previewMatch && <button type="button" className="button text-sm" disabled={busy} onClick={() => void finish()}>Finalizar partida</button>}{previewMatch && <button type="button" className="button text-sm font-bold" disabled={busy} onClick={() => void savePreview()}>Salvar partida</button>}</div></div>{editingScore && !match.finished_at && !setClosed && <ScoreEditor key={setNumber} teamAName={match.team_a_name} teamBName={match.team_b_name} setNumber={setNumber} current={matchScore(previewMatch ? previewRecords : (records ?? []), setNumber, match.score_adjustments)} adjusted={!!match.score_adjustments[String(setNumber)]} busy={busy} onSave={score => void saveScore(score)} onReset={() => void saveScore(null)} onCancel={() => setEditingScore(false)} />}{!previewMatch && <DeviceBar role={role} deviceId={session.deviceId} devices={session.devices} live={session.live} error={session.error} busy={session.busy} onSelect={next => void session.select(next)} />}<nav aria-label="Áreas da partida" className="flex flex-wrap gap-2">{([{ id: "action", label: "Coletor 1 · Ações", icon: Activity }, { id: "spatial", label: "Coletor 2 · Trajetórias", icon: Map }, { id: "monitor", label: "Acompanhamento", icon: BarChart3 }] as const).filter(item => tabs.includes(item.id)).map(item => <button type="button" key={item.id} disabled={!!match.finished_at && item.id !== "monitor"} aria-current={tab === item.id ? "page" : undefined} onClick={() => setTab(item.id)} className={`button flex items-center gap-2 text-sm ${tab === item.id ? "active" : ""}`}><item.icon size={16} />{item.label}</button>)}</nav>{setClosed && !match.finished_at && tab !== "monitor" && <p role="status" className="panel p-3 text-sm">O set {setNumber} está encerrado e não aceita novos registros. Use &quot;Reabrir set&quot; para corrigir ou escolha outro set.</p>}{tab === "action" && !match.finished_at && <div className="flex flex-wrap items-center gap-3"><button type="button" className={`button text-sm ${simpleMode ? "active" : ""}`} aria-pressed={simpleMode} onClick={() => setSimpleMode(on => !on)}>{simpleMode ? "Modo simples ativado" : "Ativar modo simples"}</button><span className="muted text-xs">{simpleMode ? "Registra só a equipe observada, sem escolher atletas." : "Registro completo, com atleta, posição e rodízio."}</span></div>}{tab === "action" && !match.finished_at && (simpleMode ? <SimpleCollector key={`simple-${match.id}`} match={match} setNumber={setNumber} save={save} rotate={rotate} busy={busy || setClosed} onUndo={undoAction} onReplaceLast={replaceLastAction} records={previewMatch ? previewRecords : (records ?? [])} initialServer={initialServers[setNumber] ?? "A"} onInitialServerChange={side => setInitialServers(current => ({ ...current, [setNumber]: side }))} /> : <ActionCollector key={match.id} match={match} setNumber={setNumber} save={save} rotate={rotate} busy={busy || setClosed} records={previewMatch ? previewRecords : (records ?? [])} initialServer={initialServers[setNumber] ?? "A"} onInitialServerChange={side => setInitialServers(current => ({ ...current, [setNumber]: side }))} />)}{tab === "spatial" && !match.finished_at && <SpatialCollector key={match.id} match={match} setNumber={setNumber} save={save} onUndo={undoSpatial} busy={busy || setClosed} records={previewMatch ? previewRecords : (records ?? [])} />}{(tab === "monitor" || match.finished_at) && (previewMatch ? <Monitor match={match} records={previewRecords} /> : records ? <Monitor match={match} records={records} /> : <p className="muted">Carregando registros...</p>)}</>}
    </div>{dialog}</main>
}
