import type { ObserveRecord } from "@/lib/observe-volleyball/data"
import type { TeamConfig } from "@/lib/video-scout/match"
import { playerStats } from "@/lib/observe-volleyball/player-stats"
import { computeTGP } from "@/lib/tgp"
import { Panel } from "./analysis-panels"

export function ActionBreakdown({ skill, actions }: { skill: "defesa" | "levantamento"; actions: ObserveRecord[] }) {
  const rows = actions.filter(r => r.skill === skill)
  const values = skill === "defesa" ? [["AT", "Defesa de ataque"], ["CO", "Cobertura"], ["VL", "Volume"]] : [["P", "Ponta"], ["M", "Meio"], ["O", "Oposto"], ["F", "Fundo"], ["S", "Segunda"]]
  const setters = Array.from(new Set(rows.filter(r => r.player_number !== null).map(r => `${r.player_number}|${r.player_name ?? ""}`)))
  return <Panel title={skill === "defesa" ? "Defesas por contexto" : "Distribuição dos levantamentos"}><div className="obs-breakdown">{values.map(([value, label]) => <div key={value}><span>{label}</span><strong>{rows.filter(r => (skill === "defesa" ? r.detail ?? r.result : r.result) === value).length}</strong></div>)}<div><span>Erros</span><strong>{rows.filter(r => r.result === "erro").length}</strong></div><div><span>Total</span><strong>{rows.length}</strong></div></div>{skill === "levantamento" && setters.length > 0 && <div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th>Levantador</th>{values.map(([value]) => <th key={value}>{value}</th>)}<th>Erros</th><th>Total</th></tr></thead><tbody>{setters.map(key => { const [number, name] = key.split("|"); const own = rows.filter(r => r.player_number === Number(number)); return <tr key={key}><th>#{number} {name}</th>{values.map(([value]) => <td key={value}>{own.filter(r => r.result === value).length}</td>)}<td>{own.filter(r => r.result === "erro").length}</td><td>{own.length}</td></tr> })}</tbody></table></div>}<p className="obs-caption">{skill === "defesa" ? "Classificação conforme a ação registrada imediatamente antes da defesa." : "Total da equipe e detalhamento por levantador, conforme o destino registrado no coletor."}</p></Panel>
}
export function PlayerSheet({ team, actions }: { team: TeamConfig; actions: ObserveRecord[] }) {
  const groups = [
    { label: "Passe", columns: ["A", "B", "C", "Erro"] },
    { label: "Saque", columns: ["Certo", "Ponto", "Erro"] },
    { label: "Ataque", columns: ["Certo", "Ponto", "Erro"] },
    { label: "Bloqueio", columns: ["Certo", "Ponto", "Erro"] },
    { label: "Defesa", columns: ["AT", "CO", "VL", "Erro"] },
    { label: "Levantamento", columns: ["P", "M", "O", "F", "S", "Erro"] },
    { label: "Indicadores", columns: ["TG", "TP", "TE", "TGP"] },
  ]
  return <Panel title="Planilha individual"><div className="obs-table-scroll"><table className="obs-data-table"><thead><tr><th rowSpan={2} scope="col">Atleta</th>{groups.map(group => <th key={group.label} colSpan={group.columns.length} scope="colgroup">{group.label}</th>)}</tr><tr>{groups.flatMap(group => group.columns.map((column, index) => <th key={`${group.label}-${column}-${index}`} scope="col">{column}</th>))}</tr></thead><tbody>{team.players.map(player => {
    const stats = playerStats(actions, player.number)
    const { skills, passes, defenses, settings, tg, tp, te } = stats
    const values = [passes.A, passes.B, passes.C, passes.erro, skills.saque.certo, skills.saque.ponto, skills.saque.erro, skills.ataque.certo, skills.ataque.ponto, skills.ataque.erro, skills.bloqueio.certo, skills.bloqueio.ponto, skills.bloqueio.erro, defenses.AT, defenses.CO, defenses.VL, skills.defesa.erro, settings.P, settings.M, settings.O, settings.F, settings.S, skills.levantamento.erro, tg, tp, te, `${computeTGP({ tp, te, tg })}%`]
    return <tr key={player.id}><th scope="row">#{player.number} {player.name}</th>{values.map((value, index) => <td key={index}>{value}</td>)}</tr>
  })}</tbody></table></div><p className="obs-caption">TP: ações positivas; TE: erros, incluindo passe C; TG: pontos de saque, ataque e bloqueio. TGP segue a fórmula dos outros scouts. Na defesa, AT, CO e VL indicam o contexto, inclusive quando houve erro. Ataque seguido imediatamente por bloqueio ponto adversário conta como erro.</p></Panel>
}
