"use client"

import { useMemo } from "react"
import { BarChart3, CheckCircle2, Gauge, Lightbulb, Network, PieChart, Target, TrendingUp, Volleyball, XCircle } from "lucide-react"
import type { ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { buildSetting, settingKeys, type SettingRow } from "@/lib/observe-volleyball/skill-dashboards"
import { DashHeader, DashPanel, Donut, Insights, KpiBar, Legend, PositionBars, SetLines } from "./skill-dash-parts"

// Posições na quadra (viewBox 420x250) e a numeração de cada zona.
const spots: Record<string, { x: number; y: number; zone: string }> = {
  P: { x: 105, y: 62, zone: "4" },
  M: { x: 210, y: 62, zone: "3" },
  O: { x: 315, y: 62, zone: "2" },
  F: { x: 150, y: 182, zone: "6" },
  S: { x: 330, y: 182, zone: "1" },
}
const setter = { x: 232, y: 122 }

function DistributionCourt({ rows }: { rows: SettingRow[] }) {
  const label = rows.map(r => `${r.label} ${r.pct}%`).join(", ")
  return <svg className="obs-dash-court" viewBox="0 0 420 250" role="img" aria-label={`Distribuição do levantamento: ${label}`}>
    <defs>
      <marker id="obs-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#f6f8fc" /></marker>
    </defs>
    <polygon points="62,14 358,14 412,238 8,238" fill="#e77c18" stroke="#ffd9a3" strokeWidth="4" strokeLinejoin="round" />
    <line x1="35" y1="126" x2="385" y2="126" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeDasharray="7 6" />
    <line x1="62" y1="14" x2="358" y2="14" stroke="#f6f8fc" strokeWidth="6" />
    {rows.map(r => {
      const spot = spots[r.key]
      const cx = (setter.x + spot.x) / 2 + (r.key === "F" || r.key === "S" ? 14 : 0)
      const cy = Math.min(setter.y, spot.y) + Math.abs(setter.y - spot.y) * (spot.y < setter.y ? 0.25 : 0.75)
      return <path key={r.key} d={`M${setter.x} ${setter.y} Q${cx} ${cy} ${spot.x + (spot.x < setter.x ? 24 : -24)} ${spot.y + (spot.y < setter.y ? 24 : -24)}`} fill="none" stroke="#071b2e" strokeWidth={1.6 + r.pct / 14} strokeLinecap="round" markerEnd="url(#obs-arrow)" opacity={r.count ? 0.9 : 0.25} />
    })}
    <circle cx={setter.x} cy={setter.y} r="9" fill="#2494e8" stroke="#fff" strokeWidth="2.5" />
    {rows.map(r => {
      const spot = spots[r.key]
      return <g key={r.key}>
        <circle cx={spot.x} cy={spot.y} r="29" fill="#0a2036" stroke="#f6f8fc" strokeWidth="2.5" />
        <text x={spot.x} y={spot.y - 3} textAnchor="middle" fill="#fff" fontSize="19" fontWeight="900">{r.short}</text>
        <text x={spot.x} y={spot.y + 15} textAnchor="middle" fill="#ffb347" fontSize="13" fontWeight="800">{r.pct}%</text>
        <text x={spot.x + (spot.x < 200 ? -42 : spot.x > 280 ? 42 : 0)} y={spot.y + (spot.x === 210 ? 46 : 38)} textAnchor="middle" fill="#0a2036" fontSize="22" fontWeight="900">{spot.zone}</text>
      </g>
    })}
    <text x="40" y="226" textAnchor="middle" fill="#0a2036" fontSize="22" fontWeight="900">5</text>
  </svg>
}

export function SettingDashboard({ match, records, side, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; side: Side; setNumber: string }) {
  const data = useMemo(() => buildSetting(records, side, setNumber), [records, side, setNumber])
  const teamName = side === "A" ? match.team_a_name : match.team_b_name
  const hasData = data.total > 0
  return <div className="obs-dash">
    <DashHeader title="ANÁLISE DO LEVANTAMENTO" match={match} records={records} teamName={teamName} setNumber={setNumber} />
    {!hasData && <p className="obs-empty">Nenhum levantamento registrado neste filtro. Os gráficos aparecem assim que houver destinos (P, M, O, F, S) no coletor.</p>}
    <div className="obs-dash-grid">
      <DashPanel title="Resumo do Levantamento" icon={PieChart}>
        <div className="obs-dash-split">
          <Donut slices={data.rows.map(r => ({ value: r.count, color: r.color, label: r.label }))} total={data.total} caption="levantamentos" />
          <Legend rows={data.rows.map(r => ({ label: `${r.label} (${r.short})`, color: r.color, count: r.count, pct: r.pct }))} />
        </div>
        {data.errors > 0 && <p className="obs-caption">{data.errors} erro{data.errors === 1 ? "" : "s"} de levantamento não entram na distribuição.</p>}
      </DashPanel>
      <DashPanel title="Distribuição do Levantamento" icon={Network}>
        <DistributionCourt rows={data.rows} />
      </DashPanel>
      <DashPanel title="Eficiência do Levantamento" subtitle="(Levantamento → Resultado do Ataque)" icon={BarChart3}>
        <div className="obs-table-scroll">
          <table className="obs-dash-table">
            <thead><tr><th>Destino</th><th>Ataques</th><th>Pontos</th><th>Erros</th><th>Eficiência</th></tr></thead>
            <tbody>
              {data.rows.map(r => <tr key={r.key}><th scope="row"><i style={{ background: r.color }} aria-hidden="true" />{r.label} ({r.short})</th><td>{r.attacks}</td><td>{r.points}</td><td>{r.attackErrors}</td><td>{r.attacks ? `${r.efficiency}%` : "—"}</td></tr>)}
            </tbody>
            <tfoot><tr><th scope="row">Total</th><td>{data.totals.attacks}</td><td>{data.totals.points}</td><td>{data.totals.attackErrors}</td><td>{data.totals.attacks ? `${data.totals.efficiency}%` : "—"}</td></tr></tfoot>
          </table>
        </div>
        <p className="obs-caption">Cada levantamento é ligado ao primeiro ataque da mesma equipe que o segue no mesmo set. Eficiência = pontos / ataques.</p>
      </DashPanel>
      <DashPanel title="Levantamentos por Set" subtitle="(Percentual)" icon={TrendingUp}>
        <SetLines data={data.bySet} series={settingKeys.map(k => ({ key: k.key, label: `${k.label} (${k.short})`, color: k.color }))} />
      </DashPanel>
      <DashPanel title="Levantamentos por Rotação" subtitle="(posição do levantador)" icon={BarChart3}>
        <PositionBars rows={data.byPosition} />
      </DashPanel>
      <DashPanel title="Principais Insights" icon={Lightbulb}>
        <Insights items={data.insights} empty="Os insights aparecem quando houver levantamentos registrados." />
      </DashPanel>
    </div>
    <KpiBar items={[
      { label: "Levantamentos", value: data.total, icon: Volleyball },
      { label: "Ataques", value: data.totals.attacks, icon: CheckCircle2 },
      { label: "Pontos", value: data.totals.points, icon: Target },
      { label: "Erros", value: data.totals.attackErrors, icon: XCircle },
      { label: "Eficiência", value: data.totals.attacks ? `${data.totals.efficiency}%` : "—", icon: Gauge },
    ]} />
  </div>
}
