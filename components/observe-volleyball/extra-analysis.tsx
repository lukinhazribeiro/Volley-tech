import type { ObserveRecord, Skill } from "@/lib/observe-volleyball/data"
import type { TeamConfig } from "@/lib/video-scout/match"
import { Panel } from "./analysis-panels"

export function ActionBreakdown({ skill, actions }: { skill: "defesa" | "levantamento"; actions: ObserveRecord[] }) {
  const rows = actions.filter(r => r.skill === skill)
  const values = skill === "defesa" ? [["AT", "Defesa de ataque"], ["CO", "Cobertura"], ["VL", "Volume"]] : [["P", "Ponta"], ["M", "Meio"], ["O", "Oposto"], ["F", "Fundo"], ["S", "Segunda"]]
  return <Panel title={skill === "defesa" ? "Defesas por contexto" : "Distribuição dos levantamentos"}><div className="obs-breakdown">{values.map(([value, label]) => <div key={value}><span>{label}</span><strong>{rows.filter(r => (skill === "defesa" ? r.detail ?? r.result : r.result) === value).length}</strong></div>)}<div><span>Erros</span><strong>{rows.filter(r => r.result === "erro").length}</strong></div><div><span>Total</span><strong>{rows.length}</strong></div></div><p className="obs-caption">{skill === "defesa" ? "Classificação conforme a ação registrada imediatamente antes da defesa." : "Distribuição conforme o destino registrado no coletor."}</p></Panel>
}

export function PlayerSheet({ team, actions }: { team: TeamConfig; actions: ObserveRecord[] }) {
  const skills: Skill[] = ["saque", "passe", "ataque", "bloqueio", "defesa", "levantamento"]
  return <Panel title="Planilha individual"><div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Atleta</th>{skills.map(skill => <th key={skill}>{skill}</th>)}<th>Pontos</th><th>Erros</th></tr></thead><tbody>{team.players.map(player => { const rows = actions.filter(r => r.player_number === player.number); return <tr key={player.id}><th>#{player.number} {player.name}</th>{skills.map(skill => <td key={skill}>{rows.filter(r => r.skill === skill).length}</td>)}<td>{rows.filter(r => r.result === "ponto").length}</td><td>{rows.filter(r => r.result === "erro").length}</td></tr> })}</tbody></table></div><p className="obs-caption">Total de ações por fundamento, com pontos e erros individuais.</p></Panel>
}

const origins: Record<string, [number, number]> = { P4: [25, 72], P3: [50, 72], P2: [75, 72], P5: [25, 92], P6: [50, 92], P1: [75, 92] }
const destinations: Record<number, [number, number]> = { 4: [25, 12], 3: [50, 12], 2: [75, 12], 7: [25, 25], 8: [50, 25], 9: [75, 25], 5: [25, 38], 6: [50, 38], 1: [75, 38] }
export function AttackPaths({ spatial }: { spatial: ObserveRecord[] }) {
  const paths = spatial.filter(r => r.skill === "ataque" && r.origin && origins[r.origin] && r.destination && destinations[r.destination])
  return <Panel title="Trajetórias dos ataques"><svg viewBox="0 0 100 100" role="img" aria-label={`${paths.length} trajetórias de ataque registradas`} className="mx-auto w-full max-w-sm rounded-md border border-[var(--obs-border)]"><rect x="10" y="5" width="80" height="90" fill="#ffbd70" stroke="#fff" /><line x1="10" y1="50" x2="90" y2="50" stroke="#061629" strokeWidth="1" />{paths.map(r => { const from = origins[r.origin!]; const to = destinations[r.destination!]; return <g key={r.id}><line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="#061629" strokeWidth="0.8" opacity="0.65" /><circle cx={to[0]} cy={to[1]} r="1.5" fill="#061629" /></g> })}</svg><p className="obs-caption">{paths.length ? `${paths.length} trajetórias por origem e destino.` : "Nenhuma trajetória de ataque registrada."}</p></Panel>
}
