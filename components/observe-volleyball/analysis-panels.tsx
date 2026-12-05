"use client"

import { Activity, BarChart3, CheckCircle2, MapPin, Target, Volleyball } from "lucide-react"
import type { ObserveRecord, Side, Skill } from "@/lib/observe-volleyball/data"
import { pointEvents } from "@/lib/observe-volleyball/report"
import { AttackDirectionCourt } from "./attack-direction-court"

import { destinationZones } from "@/lib/observe-volleyball/attack-directions"

const zones = destinationZones
const names: Record<Skill, string> = { passe: "Passe (recepção)", saque: "Saque", ataque: "Ataque", bloqueio: "Bloqueio", defesa: "Defesa", levantamento: "Levantamento", adversario: "Adversário" }
const labels: Record<string, string> = { A: "A", B: "B", C: "C", certo: "Certo", ponto: "Ponto", erro: "Erro", AT: "AT", VL: "VL", CO: "CO", P: "Ponta", M: "Meio", O: "Oposto", F: "Fundo", S: "Segunda" }
const percent = (part: number, total: number) => total ? `${Math.round(part / total * 100)}%` : "—"
const count = (rows: ObserveRecord[], result: string) => rows.filter(r => r.result === result).length

export function Panel({ title, children, icon: Icon = BarChart3, className = "" }: { title: string; children: React.ReactNode; icon?: typeof BarChart3; className?: string }) {
  return <section className={`obs-analysis-panel ${className}`}><h3><Icon size={21} aria-hidden="true" />{title}</h3>{children}</section>
}

function Breakdown({ rows, field = "result" }: { rows: ObserveRecord[]; field?: "result" | "detail" }) {
  const values = Array.from(new Set(rows.map(r => r[field]).filter((v): v is string => Boolean(v))))
  if (!values.length) return <p className="obs-empty">Nenhum registro neste filtro.</p>
  return <div className="obs-breakdown">{values.map((value, index) => { const n = rows.filter(r => r[field] === value).length; return <div key={value}><span className={`obs-key key-${index % 4}`} aria-hidden="true" /><span>{labels[value] ?? value}</span><strong>{n} <small>({percent(n, rows.length)})</small></strong></div> })}</div>
}

function Ring({ rows, title }: { rows: ObserveRecord[]; title: string }) {
  const success = rows.filter(r => r.result !== "erro").length
  const amount = rows.length ? success / rows.length * 100 : 0
  return <div className="obs-ring-wrap"><div className="obs-ring" style={{ background: `conic-gradient(var(--obs-accent) ${amount}%, var(--obs-blue) ${amount}% 100%)` }}><div><strong>{percent(success, rows.length)}</strong><span>{title}</span></div></div><Breakdown rows={rows} /></div>
}

export function Totals({ rows, title = "Ações" }: { rows: ObserveRecord[]; title?: string }) {
  return <div className="obs-analysis-totals">{[[title, rows.length], ["Pontos", count(rows, "ponto")], ["Certos", count(rows, "certo")], ["Erros", count(rows, "erro")], ["Pontos / ações", percent(count(rows, "ponto"), rows.length)]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
}

function OpponentPanel({ records, side, setNumber }: { records: ObserveRecord[]; side: Side; setNumber: string }) {
  const set = setNumber === "all" ? undefined : Number(setNumber)
  const events = pointEvents(records).filter(e => set === undefined || e.set === set)
  const rival: Side = side === "A" ? "B" : "A"
  const rows: Array<[string, number]> = [
    ["Pontos que o adversário fez", events.filter(e => e.winner === rival && e.kind === "ponto").length],
    ["Pontos por erros meus", events.filter(e => e.winner === rival && e.kind === "erro").length],
    ["Erros do adversário", events.filter(e => e.winner === side && e.kind === "erro").length],
  ]
  const total = rows.reduce((sum, [, n]) => sum + n, 0)
  const colors = ["var(--obs-accent)", "var(--obs-blue)", "#b4c4d1"]
  let start = 0
  const stops = rows.map(([, n], index) => { const from = start; start += total ? n / total * 100 : 0; return `${colors[index]} ${from}% ${start}%` }).join(", ")
  return <Panel title="Adversário" icon={Volleyball}>
    {total === 0 ? <p className="obs-empty">Nenhum ponto registrado neste filtro.</p> : <div className="obs-ring-wrap">
      <div className="obs-ring" role="img" aria-label={rows.map(([label, n]) => `${label}: ${n}`).join(", ")} style={{ background: `conic-gradient(${stops})` }}><div><strong>{total}</strong><span>pontos</span></div></div>
      <div className="obs-breakdown">{rows.map(([label, n], index) => <div key={label}><span className={`obs-key key-${index}`} aria-hidden="true" /><span>{label}</span><strong>{n} <small>({percent(n, total)})</small></strong></div>)}</div>
    </div>}
    <p className="obs-caption">Pontos do adversário: {rows[0][1] + rows[1][1]} · Erros dele que viraram ponto para nós: {rows[2][1]}</p>
  </Panel>
}

export function Summary({ actions, records, side, setNumber }: { actions: ObserveRecord[]; records: ObserveRecord[]; side: Side; setNumber: string }) {
  const skills: Skill[] = ["passe", "saque", "ataque", "bloqueio", "defesa", "levantamento"]
  return <><div className="obs-analysis-heading"><span>Observe Volleyball</span><h2>ANÁLISE DO JOGO</h2></div><div className="obs-summary-grid">{skills.map(skill => { const rows = actions.filter(r => r.skill === skill); return <Panel key={skill} title={names[skill]} icon={skill === "ataque" ? Target : Volleyball}><Ring rows={rows} title="sem erro" /></Panel> })}<OpponentPanel records={records} side={side} setNumber={setNumber} /><Panel title="Evolução por set" icon={Activity}><p className="obs-caption">Ações sem erro / ações registradas</p><div className="obs-evolution">{[1, 2, 3, 4, 5].map(n => { const rows = actions.filter(r => r.set_number === n); const good = rows.filter(r => r.result !== "erro").length; return <div key={n}><span>Set {n}</span><div><i style={{ width: rows.length ? `${good / rows.length * 100}%` : "0%" }} /></div><b>{percent(good, rows.length)}</b></div> })}</div></Panel></div><Totals rows={actions} /></>
}

function Court({ rows, type }: { rows: ObserveRecord[]; type: "origin" | "destination" }) {
  const positions = type === "destination" ? zones : ["P4", "P3", "P2", "P5", "P6", "P1"]
  return <div className={`obs-analysis-court ${type}`} aria-label={type === "origin" ? "Distribuição por origem" : "Distribuição por destino"}>{positions.map(p => { const n = rows.filter(r => type === "origin" ? r.origin === p : r.destination === p).length; return <div key={p}><strong>{p}</strong><span>{n}</span><small>{percent(n, rows.length)}</small></div> })}</div>
}

function EfficiencyTable({ spatial, actions, by }: { spatial: ObserveRecord[]; actions: ObserveRecord[]; by: "origin" | "detail" }) {
  const values = Array.from(new Set(spatial.map(r => r[by]).filter((v): v is string => Boolean(v))))
  const actionById = new Map(actions.map(a => [a.id, a]))
  return <div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>{by === "origin" ? "Origem" : "Tipo"}</th><th>Trajetórias</th><th>Associadas</th><th>Pontos</th><th>Pontos / associadas</th></tr></thead><tbody>{values.map(value => { const group = spatial.filter(r => r[by] === value); const paired = group.map(r => r.linked_action_id ? actionById.get(r.linked_action_id) : undefined).filter((r): r is ObserveRecord => Boolean(r)); const points = count(paired, "ponto"); return <tr key={value}><th>{value}</th><td>{group.length}</td><td>{paired.length}</td><td>{points}</td><td>{percent(points, paired.length)}</td></tr> })}{!values.length && <tr><td colSpan={5}>Nenhuma trajetória registrada.</td></tr>}</tbody></table></div>
}

export function SkillAnalysis({ skill, actions, spatial }: { skill: "saque" | "ataque"; actions: ObserveRecord[]; spatial: ObserveRecord[] }) {
  const a = actions.filter(r => r.skill === skill); const s = spatial.filter(r => r.skill === skill)
  const topZone = zones.map(z => ({ z, n: s.filter(r => r.destination === z).length })).sort((x, y) => y.n - x.n)[0]
  return <><div className="obs-analysis-heading"><span>Observe Volleyball</span><h2>ANÁLISE DE {skill.toUpperCase()} — {skill === "saque" ? "ORIGEM E DESTINO" : "DIREÇÕES E PADRÕES"}</h2></div><div className="obs-skill-grid"><Panel title={skill === "saque" ? "Tipos de saque" : "Tipos de ataque"} icon={Volleyball}><Breakdown rows={s} field="detail" /></Panel><Panel title="Origem da trajetória" icon={MapPin}><Court rows={s} type="origin" /></Panel><Panel title="Destino (9 zonas)" icon={Target}>{skill === "ataque" ? <AttackDirectionCourt spatial={s} /> : <Court rows={s} type="destination" />}</Panel><Panel title={`Resultado do ${skill}`}><Ring rows={a} title="sem erro" /></Panel><Panel title="Pontos por tipo"><EfficiencyTable spatial={s} actions={a} by="detail" /></Panel><Panel title="Pontos por origem"><EfficiencyTable spatial={s} actions={a} by="origin" /></Panel><Panel title="Distribuição do destino" className="obs-wide"><div className="obs-zone-bars">{zones.map(z => { const n = s.filter(r => r.destination === z).length; const max = Math.max(1, ...zones.map(zone => s.filter(r => r.destination === zone).length)); return <div key={z}><span>{percent(n, s.length)}</span><div><i style={{ height: `${n / max * 100}%` }} /></div><b>{z}</b></div> })}</div></Panel><Panel title="Principais informações" icon={CheckCircle2}><ul className="obs-insights"><li>{a.length} ações e {s.length} trajetórias registradas.</li><li>{s.filter(r => r.linked_action_id).length} trajetórias associadas a uma ação.</li><li>{topZone.n ? `Zona ${topZone.z}: ${topZone.n} trajetórias (${percent(topZone.n, s.length)}).` : "Ainda não há destinos registrados."}</li><li>{count(a, "ponto")} pontos em {a.length} ações.</li></ul></Panel></div><p className="obs-caption">Os resultados por origem e tipo consideram apenas trajetórias associadas; ações e trajetórias pendentes não são presumidas como pares.</p><Totals rows={a} title={skill === "saque" ? "Saques" : "Ataques"} /></>
}

export { names, labels, percent, zones }
