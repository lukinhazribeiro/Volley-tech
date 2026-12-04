"use client"

import { useMemo } from "react"
import { BarChart3, CheckCircle2, Gauge, Lightbulb, MapPin, PieChart, Shield, TrendingUp, Users, XCircle } from "lucide-react"
import type { ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { buildDefense, defenseKeys } from "@/lib/observe-volleyball/skill-dashboards"
import { DashHeader, DashPanel, Donut, Insights, KpiBar, Legend, PositionBars, SetLines } from "./skill-dash-parts"

// Quadra vista da rede (topo): linha da frente P4 P3 P2, fundo P5 P6 P1.
const grid = [["P4", "P3", "P2"], ["P5", "P6", "P1"]]

function DefenseMap({ rows }: { rows: Array<{ position: string; count: number; pct: number; errors: number }> }) {
  const max = Math.max(1, ...rows.map(r => r.count))
  const by = new Map(rows.map(r => [r.position, r]))
  return <div className="obs-defense-map" role="img" aria-label={`Defesas por posição: ${rows.map(r => `${r.position} ${r.count}`).join(", ")}`}>
    <span className="obs-defense-net">Rede</span>
    {grid.flat().map(position => {
      const row = by.get(position)
      const count = row?.count ?? 0
      return <div key={position} style={{ background: `rgba(255,138,0,${0.12 + (count / max) * 0.6})` }}>
        <strong>{position}</strong>
        <b>{count}</b>
        <small>{count ? `${row?.pct}%` : "—"}</small>
      </div>
    })}
  </div>
}

export function DefenseDashboard({ match, records, side, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; side: Side; setNumber: string }) {
  const data = useMemo(() => buildDefense(records, side, setNumber), [records, side, setNumber])
  const teamName = side === "A" ? match.team_a_name : match.team_b_name
  return <div className="obs-dash">
    <DashHeader title="ANÁLISE DA DEFESA" match={match} records={records} teamName={teamName} setNumber={setNumber} />
    {data.total === 0 && <p className="obs-empty">Nenhuma defesa registrada neste filtro. Os gráficos aparecem assim que houver defesas no coletor.</p>}
    <div className="obs-dash-grid">
      <DashPanel title="Resumo da Defesa" icon={PieChart}>
        <div className="obs-dash-split">
          <Donut slices={data.rows.map(r => ({ value: r.count, color: r.color, label: r.label }))} total={data.total} caption="defesas" />
          <Legend rows={data.rows.map(r => ({ label: `${r.label} (${r.short})`, color: r.color, count: r.count, pct: r.pct }))} />
        </div>
        <p className="obs-caption">Contexto conforme a ação registrada imediatamente antes da defesa.</p>
      </DashPanel>
      <DashPanel title="Mapa da Defesa" subtitle="(posição de quem defendeu)" icon={MapPin}>
        <DefenseMap rows={data.byPosition} />
      </DashPanel>
      <DashPanel title="Eficiência da Defesa" subtitle="(por atleta)" icon={Users}>
        <div className="obs-table-scroll">
          <table className="obs-dash-table">
            <thead><tr><th>Atleta</th><th>Defesas</th><th>AT</th><th>CO</th><th>VL</th><th>Erros</th><th>Aprov.</th></tr></thead>
            <tbody>
              {data.athletes.map(a => <tr key={a.id}><th scope="row">{a.name}</th><td>{a.total}</td><td>{a.AT}</td><td>{a.CO}</td><td>{a.VL}</td><td>{a.errors}</td><td>{a.efficiency}%</td></tr>)}
              {!data.athletes.length && <tr><td colSpan={7}>Sem defesas por atleta.</td></tr>}
            </tbody>
            <tfoot><tr><th scope="row">Total</th><td>{data.total}</td><td>{data.rows[0].count}</td><td>{data.rows[1].count}</td><td>{data.rows[2].count}</td><td>{data.errors}</td><td>{data.total ? `${data.efficiency}%` : "—"}</td></tr></tfoot>
          </table>
        </div>
        <p className="obs-caption">Aproveitamento = defesas sem erro / defesas registradas.</p>
      </DashPanel>
      <DashPanel title="Defesas por Set" subtitle="(Percentual por contexto)" icon={TrendingUp}>
        <SetLines data={data.bySet} series={defenseKeys.map(k => ({ key: k.key, label: `${k.label} (${k.short})`, color: k.color }))} />
      </DashPanel>
      <DashPanel title="Defesas por Posição" icon={BarChart3}>
        <PositionBars rows={data.byPosition} />
      </DashPanel>
      <DashPanel title="Principais Insights" icon={Lightbulb}>
        <Insights items={data.insights} empty="Os insights aparecem quando houver defesas registradas." />
      </DashPanel>
    </div>
    <KpiBar items={[
      { label: "Defesas", value: data.total, icon: Shield },
      { label: "Sem erro", value: data.positive, icon: CheckCircle2 },
      { label: "Defesa de ataque", value: data.rows[0].count, icon: Shield },
      { label: "Erros", value: data.errors, icon: XCircle },
      { label: "Aproveitamento", value: data.total ? `${data.efficiency}%` : "—", icon: Gauge },
    ]} />
  </div>
}
