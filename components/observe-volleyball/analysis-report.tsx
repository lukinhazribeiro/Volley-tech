"use client"

import { useMemo, useState } from "react"
import { Activity, AlertTriangle, CalendarDays, ClipboardList, Crosshair, Layers, Printer, Shield, Target, Timer, Trophy, Users, Volleyball } from "lucide-react"
import type { ObserveMatch, ObserveRecord, Side } from "@/lib/observe-volleyball/data"
import { buildReport, skillNames } from "@/lib/observe-volleyball/report"
import { effectiveRecords } from "@/lib/observe-volleyball/scoring"
import { AthleteSheet, Band, Card, DataTable, Donut, EvolutionChart, Gauge, Mini, SettingCourt, ZoneHeat, donutColors, rowsToTable } from "./report-parts"
import "./report.css"

function duration(match: ObserveMatch) {
  if (!match.finished_at) return "em andamento"
  const minutes = Math.max(0, Math.round((new Date(match.finished_at).getTime() - new Date(match.created_at).getTime()) / 60000))
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}min` : `${minutes}min`
}

export function AnalysisReport({ match, records, side, setNumber }: { match: ObserveMatch; records: ObserveRecord[]; side: Side; setNumber: string }) {
  const [notes, setNotes] = useState("")
  const report = useMemo(() => buildReport(match, records, side, setNumber), [match, records, side, setNumber])
  const teamName = side === "A" ? match.team_a_name : match.team_b_name
  const opponentName = side === "A" ? match.team_b_name : match.team_a_name
  const team = side === "A" ? match.team_a : match.team_b
  const teamActions = useMemo(() => effectiveRecords(records).filter(r => r.collector === "action" && r.side === side && (setNumber === "all" || r.set_number === Number(setNumber))), [records, side, setNumber])
  const { serve, attack, opponentPoints, setting } = report
  const opponentColors = [donutColors[0], donutColors[1], donutColors[2]]

  return <div>
    <div className="obs-report-actions">
      <p className="obs-caption">Relatório do jogo com os filtros de equipe e set selecionados. Use imprimir para salvar em PDF.</p>
      <button type="button" className="button primary" onClick={() => window.print()}><Printer size={16} aria-hidden="true" />Imprimir / salvar PDF</button>
    </div>
    <article className="obs-rpt" aria-label="Relatório estatístico do jogo">
      <header className="obs-rpt-head">
        <div className="obs-rpt-brand"><strong>VOLLEY<span>TECH</span></strong><i aria-hidden="true" /><b>OBSERVE<br />VOLLEYBALL</b></div>
        <h2>RELATÓRIO ESTATÍSTICO<br /><span>ANÁLISE DO JOGO</span></h2>
      </header>
      <ul className="obs-rpt-meta">
        <li><CalendarDays size={16} aria-hidden="true" />Jogo: {new Date(match.created_at).toLocaleDateString("pt-BR")}</li>
        <li><Users size={16} aria-hidden="true" />Equipe: {teamName}</li>
        <li><Shield size={16} aria-hidden="true" />Adversário: {opponentName}</li>
        <li><Layers size={16} aria-hidden="true" />{setNumber === "all" ? `Sets: ${report.sets.length}` : `Set ${setNumber}`}</li>
        <li><Trophy size={16} aria-hidden="true" />Placar: {report.score[side]} × {report.score[side === "A" ? "B" : "A"]}</li>
        <li><Timer size={16} aria-hidden="true" />Duração: {duration(match)}</li>
      </ul>

      <div className="obs-rpt-body">
        <div className="obs-rpt-top">
          <Card title="Resumo geral da equipe" icon={<Users size={18} aria-hidden="true" />}>
            <div className="obs-rpt-gauges">{report.gauges.map(g => <Gauge key={g.label} {...g} />)}</div>
          </Card>
          <Card title="Pontuação do adversário" icon={<Volleyball size={18} aria-hidden="true" />} className="accent">
            <div className="obs-rpt-split">
              <Donut segments={opponentPoints.rows.map((r, i) => ({ value: Math.max(0, r.count), color: opponentColors[i] }))} total={opponentPoints.total} caption="pontos" />
              <DataTable head={["Origem dos pontos", "Qtd.", "%"]} rows={opponentPoints.rows.map(r => [r.label, r.count, `${r.pct}%`])} foot={["Total de pontos do adversário", opponentPoints.total, opponentPoints.total ? "100%" : "0%"]} />
            </div>
          </Card>
          <Card title="Distribuição do levantamento" icon={<Target size={18} aria-hidden="true" />}>
            <div className="obs-rpt-split">
              <SettingCourt byKey={setting.byKey} total={setting.total} />
              <div>
                {rowsToTable(setting.rows, "Tipo", setting.total)}
                <p className="obs-rpt-note">Erros de levantamento: {setting.errors}</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="obs-rpt-mid">
          <Card title="Desempenho por fundamento" icon={<Activity size={18} aria-hidden="true" />}>
            <table className="obs-rpt-fund">
              <thead><tr><th scope="col">Fundamento</th><th scope="col">Resultado</th><th scope="col" className="num">Qtd.</th><th scope="col" className="num">%</th><th scope="col" className="num">Total</th></tr></thead>
              <tbody>{report.fundamentals.map(f => f.rows.map((row, i) => <tr key={`${f.skill}-${row.key}`} className={i === 0 ? "first" : ""}>
                {i === 0 && <th scope="rowgroup" rowSpan={f.rows.length}>{skillNames[f.skill]}</th>}
                <td>{row.label}</td><td className="num">{row.count}</td><td className="num">{row.pct}%</td>
                {i === 0 && <td className="num total" rowSpan={f.rows.length}>{f.total}</td>}
              </tr>))}</tbody>
            </table>
          </Card>

          <div className="obs-rpt-stack">
            <Band title="Análise do saque — origem e destino" icon={<Crosshair size={18} aria-hidden="true" />}>
              <Mini title="Tipo de saque">{rowsToTable(serve.types, "Tipo")}</Mini>
              <Mini title="Origem (fundo)">{rowsToTable(serve.origins, "Origem")}</Mini>
              <Mini title="Destino do saque (9 zonas)"><ZoneHeat zones={serve.zones} total={serve.zoneTotal} label="Destino do saque" /></Mini>
              <Mini title="Resultado do saque"><OutcomeBox outcome={serve.outcome} labels={["Pontos", "Certos", "Erros"]} /></Mini>
            </Band>
            <Band title="Análise do ataque — origem, destino e tipo" icon={<Target size={18} aria-hidden="true" />}>
              <Mini title="Tipos de ataque (inferido)">{rowsToTable(attack.types, "Tipo")}</Mini>
              <Mini title="Origem do ataque">{rowsToTable(attack.origins, "Origem")}</Mini>
              <Mini title="Destino do ataque (9 zonas)"><ZoneHeat zones={attack.zones} total={attack.zoneTotal} label="Destino do ataque" /></Mini>
              <Mini title="Resultado do ataque"><OutcomeBox outcome={attack.outcome} labels={["Ponto", "Certo", "Erro"]} /></Mini>
            </Band>
          </div>
        </div>

        <div className="obs-rpt-bottom">
          <Card title="Evolução por set" icon={<ClipboardList size={18} aria-hidden="true" />}>
            <p className="obs-rpt-note">Aproveitamento da equipe (ações sem erro)</p>
            {report.evolution.length ? <EvolutionChart points={report.evolution} teamName={teamName} opponentName={opponentName} /> : <p className="obs-rpt-note">Nenhum set com registros.</p>}
          </Card>
          <Card title="Erros da minha equipe" icon={<AlertTriangle size={18} aria-hidden="true" />}>
            <div className="obs-rpt-split">
              <Donut segments={report.errors.rows.map((r, i) => ({ value: r.count, color: donutColors[i % donutColors.length] }))} total={report.errors.total} caption="erros" />
              <DataTable head={["Fundamento", "Qtd.", "%"]} rows={report.errors.rows.map(r => [r.label, r.count, `${r.pct}%`])} foot={["Total de erros", report.errors.total, report.errors.total ? "100%" : "0%"]} />
            </div>
          </Card>
          <Card title="Pontos da minha equipe" icon={<Trophy size={18} aria-hidden="true" />}>
            <div className="obs-rpt-split">
              <Donut segments={report.points.rows.map((r, i) => ({ value: Math.max(0, r.count), color: donutColors[i % donutColors.length] }))} total={report.points.total} caption="pontos" />
              <DataTable head={["Origem", "Qtd.", "%"]} rows={report.points.rows.map(r => [r.label, r.count, `${r.pct}%`])} foot={["Total de pontos", report.points.total, report.points.total ? "100%" : "0%"]} />
            </div>
          </Card>
          <Card title="Pontos por set" icon={<Layers size={18} aria-hidden="true" />}>
            {report.setScores.length ? <DataTable head={["Set", teamName, opponentName]} rows={report.setScores.map(s => [s.set, s.team, s.opponent])} /> : <p className="obs-rpt-note">Nenhum set com registros.</p>}
          </Card>
        </div>

        <section className="obs-rpt-notes">
          <h3><ClipboardList size={18} aria-hidden="true" />Observações técnicas</h3>
          <label className="sr-only" htmlFor="obs-rpt-notes-field">Observações técnicas</label>
          <textarea id="obs-rpt-notes-field" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Inserir aqui as principais observações sobre o desempenho da equipe, padrões de saque, ataque, defesa e orientações para os próximos treinos." />
          <p>As observações são temporárias: aparecem na impressão, mas não são salvas.</p>
        </section>

        <Card title={`Planilha dos atletas — ${teamName}`} icon={<Users size={18} aria-hidden="true" />} className="obs-rpt-athletes">
          <AthleteSheet team={team} actions={teamActions} />
        </Card>
      </div>
    </article>
  </div>
}

function OutcomeBox({ outcome, labels }: { outcome: { ponto: number; certo: number; erro: number; total: number; efficiency: number }; labels: [string, string, string] }) {
  const items: Array<[string, number, string]> = [[labels[0], outcome.ponto, "ok"], [labels[1], outcome.certo, "mid"], [labels[2], outcome.erro, "bad"]]
  return <div className="obs-rpt-outcome">
    <ul>{items.map(([label, n, tone]) => <li key={label} className={tone}><span>{label}</span><b>{n}</b><small>{outcome.total ? `${Math.round((n / outcome.total) * 100)}%` : "0%"}</small></li>)}</ul>
    <div className="obs-rpt-eff"><span>Eficiência</span><strong>{outcome.efficiency}%</strong></div>
  </div>
}
