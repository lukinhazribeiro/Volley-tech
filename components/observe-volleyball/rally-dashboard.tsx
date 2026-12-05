"use client"

import { useMemo } from "react"
import { BarChart3, CheckCircle2, Gauge, Layers, Lightbulb, ListOrdered, PieChart, Repeat, TrendingUp, Volleyball } from "lucide-react"
import type { ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { buildRallyData, rallyTypes, type Rally } from "@/lib/observe-volleyball/rally-analysis"
import { DashHeader, DashPanel, Donut, Insights, KpiBar, Legend, PositionBars, SetLines } from "./skill-dash-parts"

const typeColor = new Map<string, string>(rallyTypes.map(t => [t.key, t.color]))
const ratio = (part: { won: number; total: number }) => (part.total ? `${part.won}/${part.total}` : "—")

function RallyLog({ rallies, match }: { rallies: Rally[]; match: ObserveMatch }) {
  const name = (side: Side | null) => (side === "A" ? match.team_a_name : side === "B" ? match.team_b_name : "—")
  return <div className="obs-table-scroll">
    <table className="obs-dash-table obs-rally-log">
      <thead><tr><th>Set</th><th>Rally</th><th>Placar</th><th>Sacador</th><th>Tipo</th><th>Defesas</th><th>Sequência</th><th>Ponto</th></tr></thead>
      <tbody>
        {rallies.map(r => <tr key={r.id}>
          <td>{r.set}</td>
          <td>{r.number}</td>
          <td>{r.score.A} × {r.score.B}</td>
          <td>{name(r.server)}</td>
          <td><span className="obs-rally-badge" style={{ background: typeColor.get(r.type) }}>{r.type === "DIR" ? "Direto" : r.type}</span></td>
          <td>{r.defenses}</td>
          <td><ol className="obs-rally-steps" aria-label={`Sequência do rally ${r.number} do set ${r.set}`}>{r.steps.map(s => <li key={s.id} className={s.side === "A" ? "a" : "b"}>{s.label}</li>)}</ol></td>
          <td>{name(r.winner)}</td>
        </tr>)}
      </tbody>
    </table>
  </div>
}

export function RallyDashboard({ match, records, side, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; side: Side; setNumber: string }) {
  const data = useMemo(() => buildRallyData(records, side, setNumber), [records, side, setNumber])
  const teamName = side === "A" ? match.team_a_name : match.team_b_name
  const log = useMemo(() => [...data.log].reverse(), [data.log])
  return <div className="obs-dash">
    <DashHeader title="TRANSIÇÃO E RALLY" match={match} records={records} teamName={teamName} setNumber={setNumber} />
    {data.total === 0 && <p className="obs-empty">Nenhum rally concluído neste filtro. Cada ponto ou erro registrado no coletor fecha um rally e ele aparece aqui.</p>}
    <div className="obs-dash-grid">
      <DashPanel title="Resumo dos Rallies" icon={PieChart}>
        <div className="obs-dash-split">
          <Donut slices={data.rows.map(r => ({ value: r.count, color: r.color, label: r.short }))} total={data.total} caption="rallies" />
          <Legend rows={data.rows.map(r => ({ label: r.label, color: r.color, count: r.count, pct: r.pct }))} />
        </div>
        <p className="obs-caption">O rally termina no ponto ou erro registrado. K1: quem recebe passa, levanta, ataca e decide. K2: quem sacou defende e contra-ataca. K3: o rally continua depois do contra-ataque do K2.</p>
      </DashPanel>
      <DashPanel title="Eficiência por Complexo" subtitle={`(${teamName})`} icon={Layers}>
        <div className="obs-table-scroll">
          <table className="obs-dash-table">
            <thead><tr><th>Tipo</th><th>Rallies</th><th>Ganhos</th><th>Perdidos</th><th>Receb.</th><th>Saque</th><th>Aprov.</th></tr></thead>
            <tbody>
              {data.rows.map(r => <tr key={r.key}><th scope="row"><i style={{ background: r.color }} aria-hidden="true" />{r.short === "DIR" ? "Direto" : r.short}</th><td>{r.count}</td><td>{r.won}</td><td>{r.lost}</td><td>{ratio(r.receiving)}</td><td>{ratio(r.serving)}</td><td>{r.count ? `${r.efficiency}%` : "—"}</td></tr>)}
            </tbody>
            <tfoot><tr><th scope="row">Total</th><td>{data.total}</td><td>{data.won}</td><td>{data.lost}</td><td>{ratio(data.sideOut)}</td><td>{ratio(data.breakPoint)}</td><td>{data.total ? `${data.efficiency}%` : "—"}</td></tr></tfoot>
          </table>
        </div>
        <ul className="obs-rally-hints">{rallyTypes.map(t => <li key={t.key}><i style={{ background: t.color }} aria-hidden="true" /><b>{t.short}</b> {t.hint}</li>)}</ul>
      </DashPanel>
      <DashPanel title="Side-out por Passe" subtitle="(quando recebe)" icon={Volleyball}>
        <div className="obs-table-scroll">
          <table className="obs-dash-table">
            <thead><tr><th>Recepção</th><th>Rallies</th><th>Pontos</th><th>Side-out</th></tr></thead>
            <tbody>
              {data.passRows.map(r => <tr key={r.key}><th scope="row">{r.label}</th><td>{r.rallies}</td><td>{r.won}</td><td>{r.rallies ? `${r.efficiency}%` : "—"}</td></tr>)}
            </tbody>
            <tfoot><tr><th scope="row">Recebendo</th><td>{data.sideOut.total}</td><td>{data.sideOut.won}</td><td>{data.sideOut.total ? `${data.sideOut.efficiency}%` : "—"}</td></tr></tfoot>
          </table>
        </div>
        <p className="obs-caption">Classificação pelo primeiro passe da equipe no rally. Rallies sem passe registrado entram só no total.</p>
      </DashPanel>
      <DashPanel title="Rallies por Set" subtitle="(Percentual por tipo)" icon={TrendingUp}>
        <SetLines data={data.bySet} series={rallyTypes.map(t => ({ key: t.key, label: t.label, color: t.color }))} />
      </DashPanel>
      <DashPanel title="Rallies por Nº de Defesas" icon={BarChart3}>
        <PositionBars rows={data.byDefenses} label="Rallies por número de defesas" />
        <p className="obs-caption">0 = K1 ou ponto direto, 1 = K2 (defesa e contra-ataque), 2 ou mais = K3 (continuação após o K2).</p>
      </DashPanel>
      <DashPanel title="Principais Insights" icon={Lightbulb}>
        <Insights items={data.insights} empty="Os insights aparecem quando houver rallies concluídos." />
      </DashPanel>
    </div>
    <DashPanel title="Registro dos Rallies" subtitle="(do mais recente ao mais antigo)" icon={ListOrdered}>
      {log.length ? <RallyLog rallies={log} match={match} /> : <p className="obs-empty">Nenhum rally registrado.</p>}
      <p className="obs-caption">Azul = {match.team_a_name} · Laranja = {match.team_b_name}. Se saque ou passe não forem coletados, o sacador é deduzido pelo último ponto.</p>
    </DashPanel>
    <KpiBar items={[
      { label: "Rallies", value: data.total, icon: Repeat },
      { label: "Side-out", value: data.sideOut.total ? `${data.sideOut.efficiency}%` : "—", icon: CheckCircle2 },
      { label: "Break point", value: data.breakPoint.total ? `${data.breakPoint.efficiency}%` : "—", icon: Volleyball },
      { label: "Maior rally", value: `${data.longest} def.`, icon: Layers },
      { label: "Aproveitamento", value: data.total ? `${data.efficiency}%` : "—", icon: Gauge },
    ]} />
  </div>
}
