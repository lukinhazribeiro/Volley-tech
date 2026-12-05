"use client"

import { useState } from "react"
import { ArrowRight, ArrowLeftRight, Info, Shield, Target, Volleyball } from "lucide-react"
import type { NewRecord, ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { effectiveRecords } from "@/lib/observe-volleyball/scoring"
import { attackDefenseLinks } from "@/lib/observe-volleyball/attack-defense"

import { destinationZones } from "@/lib/observe-volleyball/attack-directions"

const zones = destinationZones
export function SpatialCollector({ match, setNumber, save, busy, records }: { match: ObserveMatch; setNumber: number; save: (r: NewRecord) => Promise<boolean>; busy: boolean; records: ObserveRecord[] }) {
  const [side, setSide] = useState<Side>("A")
  const [skill, setSkill] = useState<"saque" | "ataque" | "defesa">("saque")
  const [origin, setOrigin] = useState("")
  const [destination, setDestination] = useState<number | null>(null)
  const [detail, setDetail] = useState("")
  const origins = skill === "saque" ? ["P5", "P6", "P1"] : ["P4", "P3", "P2", "P5", "P6", "P1"]
  const details = skill === "saque" ? ["Chão", "Flutuante", "Viagem"] : skill === "defesa" ? ["Manchete", "Toque", "Mergulho", "Rolamento", "Largada", "Bola de graça"] : ["Paralela", "Paragonal", "Diagonal maior", "Diagonal média", "Diagonal curta", "Pingo", "Bloqueio"]
  const skillLabel = { saque: "Saques", ataque: "Ataques", defesa: "Defesas" }[skill]
  const spatial = records.filter(r => r.collector === "spatial" && r.side === side && r.skill === skill)
  const actions = effectiveRecords(records).filter(r => r.collector === "action" && r.side === side && r.skill === skill)
  const links = skill === "ataque" ? attackDefenseLinks(records, side, setNumber).filter(l => l.defense) : []
  async function submit() {
    if (!origin || !destination || !detail) return
    const ok = await save({ match_id: match.id, collector: "spatial", side, set_number: setNumber, skill, player_number: null, player_name: null, position: null, result: null, origin, destination, detail })
    if (ok) { setOrigin(""); setDestination(null) }
  }
  return <div className="obs-spatial">
    <div className="obs-spatial-title"><div><b>OBSERVE<br />VOLLEYBALL</b></div><div><strong>COLETOR 2</strong><span>Mapeamento Espacial</span></div></div>
    <div className="obs-match-info">Jogo: <strong>{match.team_a_name} × {match.team_b_name}</strong><span>Set: {setNumber}</span></div>
    <button type="button" className="obs-team-switch" onClick={() => setSide(side === "A" ? "B" : "A")}><ArrowLeftRight size={20} /> Visualizar equipe: <strong>{side === "A" ? match.team_a_name : match.team_b_name}</strong></button><p className="obs-caption">A equipe da trajetória é definida automaticamente pela ação correspondente no coletor 1. Registre saques, ataques e defesas na mesma ordem nos dois coletores.</p>
    <div className="obs-skill-tabs">{(["saque", "ataque", "defesa"] as const).map(s => <button key={s} type="button" className={skill === s ? "active" : ""} aria-pressed={skill === s} onClick={() => { setSkill(s); setOrigin(""); setDestination(null); setDetail("") }}>{s === "saque" ? <Volleyball size={25} /> : s === "ataque" ? <Target size={25} /> : <Shield size={25} />}{s}</button>)}</div>
    <div className="obs-spatial-main"><section className="panel obs-detail"><h3>{skill === "saque" ? "Tipo de Saque" : skill === "defesa" ? "Tipo de Defesa" : "Direção ou finalização"}</h3>{details.map(d => <button type="button" key={d} className={`button ${detail === d ? "active" : ""}`} aria-pressed={detail === d} onClick={() => setDetail(d)}>{d}</button>)}</section>
      <section className="panel obs-mapping"><p className="obs-instruction"><Info size={21} /> Selecione a <b>ORIGEM</b> e depois o <b>DESTINO</b> (zona 4 a 1).</p><div className="obs-maps"><div className="obs-map"><h3>ORIGEM <small>{skill === "saque" ? "(Fundo da Quadra)" : skill === "defesa" ? "(Posição do defensor)" : "(Zona de Ataque)"}</small></h3><div className={`obs-map-court origin ${skill}`}><div className="obs-origin-grid">{origins.map(p => <button type="button" key={p} className={origin === p ? "selected" : ""} aria-pressed={origin === p} onClick={() => setOrigin(p)}>{p}</button>)}</div></div></div><ArrowRight className="obs-map-arrow" aria-hidden="true" /><div className="obs-map"><h3>DESTINO <small>{skill === "defesa" ? "(Para onde a bola foi)" : "(9 Zonas)"}</small></h3><div className="obs-map-court destination">{zones.map(z => <button type="button" key={z} className={destination === z ? "selected" : ""} aria-pressed={destination === z} onClick={() => setDestination(z)}>{z}</button>)}</div></div></div></section></div>
    <button className="button primary w-full" type="button" disabled={!origin || !destination || !detail || busy} onClick={() => void submit()}>Registrar {skill}</button>
    <div className="obs-spatial-stats"><section className="panel"><h3>Distribuição por {skill === "ataque" ? "Direção" : skill === "defesa" ? "Tipo de Defesa" : "Tipo de Saque"}</h3><div className="obs-stat-list">{details.map(name => { const count = spatial.filter(r => r.detail === name).length; return <div key={name}><span>{name}</span><b>{count} ({spatial.length ? Math.round(count / spatial.length * 100) : 0}%)</b></div> })}</div></section><section className="panel"><h3>Distribuição do Destino <small>(9 Zonas)</small></h3><div className="obs-bars">{zones.map(z => { const count = spatial.filter(r => r.destination === z).length; const percent = spatial.length ? Math.round(count / spatial.length * 100) : 0; return <div key={z}><span>{percent}%</span><div className="obs-bar-track"><div style={{ height: `${percent}%` }} /></div><b>{z}</b></div> })}</div></section></div>
    {skill === "ataque" && <section className="panel"><h3>Ataque certo × defesa <small>(set {setNumber})</small></h3><p className="obs-caption">O ataque certo é sempre contado como certo, com defesa certa ou errada. Registre origem e destino normalmente; a trajetória é associada ao ataque do Coletor 1.</p>
      <div className="obs-stat-list"><div><span>Ataques certos com defesa</span><b>{links.length}</b></div><div><span>Defesa certa</span><b>{links.filter(l => l.defenseOutcome === "certa").length}</b></div><div><span>Defesa errada</span><b>{links.filter(l => l.defenseOutcome === "errada").length}</b></div><div><span>Trajetória do ataque pendente</span><b>{links.filter(l => !l.trajectory).length}</b></div><div><span>Origem/destino da defesa pendente</span><b>{links.filter(l => !l.defenseTrajectory).length}</b></div></div>
      {links.length > 0 && <div className="obs-stat-list">{links.slice(-6).reverse().map(l => <div key={l.attack.id}><span>{l.attack.player_number != null ? `#${l.attack.player_number} ` : ""}Ataque certo · {l.trajectory ? `${l.trajectory.origin} → zona ${l.trajectory.destination}` : "aguardando origem e destino"}</span><b>Defesa {l.defenseOutcome}{l.defense?.player_number != null ? ` #${l.defense.player_number}` : ""} · {l.defenseTrajectory ? `${l.defenseTrajectory.origin} → zona ${l.defenseTrajectory.destination}` : "sem origem/destino"}</b></div>)}</div>}</section>}
    <div className="obs-totals">{[[skillLabel, spatial.length], ["Pontos", actions.filter(r => r.result === "ponto").length], ["Certos", actions.filter(r => r.result === "certo").length], ["Erros", actions.filter(r => r.result === "erro").length]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
  </div>
}
