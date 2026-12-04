"use client"

import { useState } from "react"
import type { NewRecord, ObserveMatch, Side } from "@/lib/observe-volleyball/data"

const zones = [4, 3, 2, 7, 8, 9, 5, 6, 1]
export function SpatialCollector({ match, setNumber, save, busy }: { match: ObserveMatch; setNumber: number; save: (r: NewRecord) => Promise<boolean>; busy: boolean }) {
  const [side, setSide] = useState<Side>("A")
  const [skill, setSkill] = useState<"saque" | "ataque">("saque")
  const [origin, setOrigin] = useState("")
  const [destination, setDestination] = useState<number | null>(null)
  const [detail, setDetail] = useState("")
  const origins = skill === "saque" ? ["P5", "P6", "P1"] : ["P4", "P3", "P2", "P5", "P6", "P1"]
  const details = skill === "saque" ? ["Chão", "Flutuante", "Viagem"] : ["Paralela", "Paragonal", "Diagonal maior", "Diagonal média", "Diagonal curta", "Pingo", "Bloqueio"]
  async function submit() {
    if (!origin || !destination || !detail) return
    const ok = await save({ match_id: match.id, collector: "spatial", side, set_number: setNumber, skill, player_number: null, player_name: null, position: null, result: null, origin, destination, detail })
    if (ok) { setOrigin(""); setDestination(null) }
  }
  return <div className="flex flex-col gap-5"><div><p className="text-sm font-bold uppercase tracking-wider text-[var(--obs-accent)]">Coletor 2</p><h2 className="text-2xl font-black italic">Mapeamento espacial</h2><p className="muted text-sm">Escolha a equipe, o tipo, a origem e o destino. A associação acontece mesmo quando as coletas chegam em momentos diferentes.</p></div>
    <div className="flex flex-wrap gap-2">{(["A", "B"] as const).map(s => <button type="button" key={s} className={`button ${side === s ? "active" : ""}`} aria-pressed={side === s} onClick={() => setSide(s)}>{s === "A" ? match.team_a_name : match.team_b_name}</button>)}</div>
    <div className="flex gap-2">{(["saque", "ataque"] as const).map(s => <button key={s} type="button" className={`button flex-1 uppercase ${skill === s ? "active" : ""}`} aria-pressed={skill === s} onClick={() => { setSkill(s); setOrigin(""); setDestination(null); setDetail("") }}>{s}</button>)}</div>
    <section className="panel p-4"><h3 className="mb-3 font-bold">{skill === "saque" ? "Tipo de saque" : "Direção ou finalização"}</h3><div className="flex flex-wrap gap-2">{details.map(d => <button type="button" key={d} className={`button text-sm ${detail === d ? "active" : ""}`} aria-pressed={detail === d} onClick={() => setDetail(d)}>{d}</button>)}</div></section>
    <div className="grid gap-4 md:grid-cols-2"><section className="panel p-4"><h3 className="mb-3 font-bold">Origem <span className="muted text-sm font-normal">· posição de {skill}</span></h3><div className={`court grid ${skill === "saque" ? "grid-cols-3" : "grid-cols-3"} p-1`}>{origins.map(p => <button type="button" key={p} className={`court-cell text-lg font-black ${origin === p ? "selected" : ""}`} aria-pressed={origin === p} onClick={() => setOrigin(p)}>{p}</button>)}</div></section><section className="panel p-4"><h3 className="mb-3 font-bold">Destino <span className="muted text-sm font-normal">· 9 zonas</span></h3><div className="court grid grid-cols-3 p-1">{zones.map(z => <button type="button" key={z} className={`court-cell text-lg font-black ${destination === z ? "selected" : ""}`} aria-pressed={destination === z} onClick={() => setDestination(z)}>{z}</button>)}</div></section></div>
    <button className="button primary w-full" type="button" disabled={!origin || !destination || !detail || busy} onClick={() => void submit()}>Registrar {skill}</button>
  </div>
}
