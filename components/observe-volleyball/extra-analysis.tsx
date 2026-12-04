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
  return <Panel title="Planilha individual"><div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Atleta</th>{skills.map(skill => <th key={skill}>{skill}</th>)}<th>Ataque · erros</th><th>Pontos</th><th>Erros</th></tr></thead><tbody>{team.players.map(player => { const rows = actions.filter(r => r.player_number === player.number); return <tr key={player.id}><th>#{player.number} {player.name}</th>{skills.map(skill => <td key={skill}>{rows.filter(r => r.skill === skill).length}</td>)}<td>{rows.filter(r => r.skill === "ataque" && r.result === "erro").length}</td><td>{rows.filter(r => r.result === "ponto").length}</td><td>{rows.filter(r => r.result === "erro").length}</td></tr> })}</tbody></table></div><p className="obs-caption">Total de ações por fundamento, com pontos e erros individuais. Ataques certos imediatamente seguidos por bloqueio ponto adversário são contabilizados como erro.</p></Panel>
}
