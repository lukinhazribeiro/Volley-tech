import { createClient } from "@/lib/supabase/client"
import type { TeamConfig } from "@/lib/video-scout/match"
import { migrateLocalPresets, type TeamPreset } from "@/lib/video-scout/team-presets"
import type { ImportCandidate } from "@/lib/hub/types"
import type { PlayerFundamentals } from "@/lib/hub/stats"
import { computeTGP } from "@/lib/tgp"
import { effectiveRecords, type ScoreAdjustments } from "./scoring"
import { playerStats } from "./player-stats"
import type { SetSettings } from "./sets"

export type Side = "A" | "B"
export type Skill = "passe" | "saque" | "ataque" | "bloqueio" | "defesa" | "levantamento" | "adversario"
export type ObserveMatch = { id: string; user_id: string; team_a_name: string; team_b_name: string; team_a: TeamConfig; team_b: TeamConfig; created_at: string; finished_at: string | null; set_limit: number; set_targets: number[]; current_set: number; closed_sets: number[]; score_adjustments: ScoreAdjustments }
export type ObserveRecord = { id: string; user_id: string; match_id: string; collector: "action" | "spatial"; side: Side; set_number: number; skill: Skill; player_number: number | null; player_name: string | null; position: string | null; result: string | null; origin: string | null; destination: number | null; detail: string | null; linked_action_id: string | null; created_at: string }
export type NewRecord = Omit<ObserveRecord, "id" | "created_at" | "user_id" | "linked_action_id"> 

async function userId() {
  const { data, error } = await createClient().auth.getUser()
  if (error || !data.user) throw new Error("Sessão expirada. Entre novamente para continuar.")
  return data.user.id
}
export async function listTeamPresets(): Promise<TeamPreset[]> {
  const owner = await userId()
  await migrateLocalPresets()
  const { data, error } = await createClient().from("vs_team_presets").select("id, name, team, saved_at").eq("user_id", owner).order("saved_at", { ascending: false })
  if (error) throw new Error("Verifique sua conexão e tente novamente.")
  return (data ?? []).map(row => ({ id: row.id, name: row.name, team: row.team, savedAt: new Date(row.saved_at).getTime() }))
}
export async function saveTeamPreset(team: TeamConfig): Promise<void> {
  const owner = await userId()
  const { side: _side, ...configuration } = team
  const { error } = await createClient().from("vs_team_presets").insert({ user_id: owner, name: team.name.trim(), team: configuration })
  if (error) throw new Error("Não foi possível salvar a equipe. Verifique sua conexão e tente novamente.")
}
export async function listMatches(): Promise<ObserveMatch[]> {
  const { data, error } = await createClient().from("observe_matches").select("*").order("created_at", { ascending: false })
  if (error) throw new Error(error.message)
  return ((data ?? []) as ObserveMatch[]).map(match => ({ ...match, score_adjustments: match.score_adjustments ?? {} }))
}
export async function listRecords(matchId: string): Promise<ObserveRecord[]> {
  const client = createClient()
  const records: ObserveRecord[] = []
  const pageSize = 1000
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.from("observe_records").select("*").eq("match_id", matchId).order("created_at", { ascending: true }).order("id", { ascending: true }).range(offset, offset + pageSize - 1)
    if (error) throw new Error(error.message)
    records.push(...((data ?? []) as ObserveRecord[]))
    if (!data || data.length < pageSize) return records
  }
}
export async function createMatch(teamA: TeamConfig, teamB: TeamConfig, sets: SetSettings): Promise<ObserveMatch> {
  const { data, error } = await createClient().from("observe_matches").insert({ user_id: await userId(), team_a_name: teamA.name, team_b_name: teamB.name, team_a: teamA, team_b: teamB, set_limit: sets.set_limit, set_targets: sets.set_targets }).select().single()
  if (error) throw new Error(error.message)
  return { ...(data as ObserveMatch), score_adjustments: (data as ObserveMatch).score_adjustments ?? {} }
}
export async function addRecord(record: NewRecord) {
  const { error } = await createClient().from("observe_records").insert({ ...record, user_id: await userId() })
  if (error) throw new Error(error.message)
}
export async function deleteMatch(id: string) {
  const { data, error } = await createClient().from("observe_matches").delete().eq("id", id).select("id")
  if (error || !data?.length) throw new Error("Não foi possível excluir a partida. Atualize a lista e tente novamente.")
}
// Grava no banco uma partida criada no modo de teste, com todos os registros na ordem em que foram feitos.
// A associação ação × trajetória é refeita pelos gatilhos do banco, como nos registros ao vivo.
export async function saveMatchWithRecords(match: ObserveMatch, records: ObserveRecord[]): Promise<ObserveMatch> {
  const created = await createMatch(match.team_a, match.team_b, { set_limit: match.set_limit, set_targets: match.set_targets })
  const changes = { current_set: match.current_set, closed_sets: match.closed_sets, score_adjustments: match.score_adjustments }
  try {
    await updateMatch(created.id, changes)
    const owner = await userId()
    const rows = [...records].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(r => ({ match_id: created.id, user_id: owner, collector: r.collector, side: r.side, set_number: r.set_number, skill: r.skill, player_number: r.player_number, player_name: r.player_name, position: r.position, result: r.result, origin: r.origin, destination: r.destination, detail: r.detail, created_at: r.created_at }))
    for (let offset = 0; offset < rows.length; offset += 100) {
      const { error } = await createClient().from("observe_records").insert(rows.slice(offset, offset + 100))
      if (error) throw new Error(error.message)
    }
  } catch (e) {
    await deleteMatch(created.id).catch(() => undefined)
    throw e
  }
  return { ...created, ...changes }
}
export type RecordFix = Pick<ObserveRecord, "id" | "side" | "player_number" | "player_name" | "position">
export async function applyRecordFixes(fixes: RecordFix[]) {
  const client = createClient()
  const results = await Promise.all(fixes.map(({ id, ...patch }) => client.from("observe_records").update(patch).eq("id", id)))
  const failed = results.find(result => result.error)
  if (failed?.error) throw new Error(failed.error.message)
}
export async function deleteAction(matchId: string, id: string) {
  const { data, error } = await createClient().from("observe_records").delete().eq("match_id", matchId).eq("id", id).eq("collector", "action").select("id")
  if (error || !data?.length) throw new Error("Não foi possível desfazer a ação. Atualize a partida e tente novamente.")
}
export async function deleteSpatial(matchId: string, id: string) {
  const { data, error } = await createClient().from("observe_records").delete().eq("match_id", matchId).eq("id", id).eq("collector", "spatial").select("id")
  if (error || !data?.length) throw new Error("Não foi possível desfazer a trajetória. Atualize a partida e tente novamente.")
}
export async function updateMatch(id: string, changes: Partial<Pick<ObserveMatch, "team_a" | "team_b" | "finished_at" | "current_set" | "closed_sets" | "score_adjustments">>) {
  const { error } = await createClient().from("observe_matches").update(changes).eq("id", id)
  if (error) throw new Error(error.message)
}

export function buildObserveCandidates(matches: ObserveMatch[], records: ObserveRecord[]): ImportCandidate[] {
  const effective = effectiveRecords(records)
  const candidates: ImportCandidate[] = []
  const blank = (): PlayerFundamentals => {
    const item = () => ({ certo: 0, erro: 0, ponto: 0, total: 0 })
    return { ataque: item(), recepcao: item(), defesa: item(), bloqueio: item(), saque: item() }
  }
  for (const match of matches) {
    for (const side of ["A", "B"] as const) {
      const team = side === "A" ? match.team_a : match.team_b
      for (const player of team.players) {
        if (!player.name?.trim()) continue
        const actions = effective.filter(r => r.match_id === match.id && r.side === side && r.collector === "action" && r.player_number === player.number)
        const stats = blank()
        for (const action of actions) {
          const key = action.skill === "passe" ? "recepcao" : action.skill
          if (!(key in stats)) continue
          const bucket = stats[key as keyof PlayerFundamentals]
          bucket.total++
          if (action.result === "erro" || (action.skill === "passe" && action.result === "C")) bucket.erro++
          else if (action.result === "ponto" && action.skill !== "bloqueio") bucket.ponto++
          else bucket.certo++
        }
        if (!actions.length) continue
        const { tp, te, tg } = playerStats(actions, player.number)
        candidates.push({ fullName: player.name.trim(), team: team.name, category: "", position: player.role ?? "", playerNumber: player.number, competition: `${match.team_a_name} x ${match.team_b_name}`, season: new Date(match.created_at).getFullYear().toString(), matchDate: match.created_at.slice(0, 10), stats, tgp: tp + te ? computeTGP({ tp, te, tg }) : null, fingerprint: `observe:${match.id}:${side}:${player.number}`, raw: { source: "observe_volleyball", matchId: match.id, side, number: player.number } })
      }
    }
  }
  return candidates
}
