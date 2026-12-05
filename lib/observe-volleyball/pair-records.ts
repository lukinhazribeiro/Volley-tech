import type { ObserveRecord } from "./data"

export function appendPairedRecord(records: ObserveRecord[], item: ObserveRecord): ObserveRecord[] {
  const linkedIds = new Set(records.map(record => record.linked_action_id).filter(Boolean))
  const partner = records.find(record => record.match_id === item.match_id && record.collector !== item.collector && record.set_number === item.set_number && record.skill === item.skill && (item.skill === "saque" || item.skill === "ataque" || item.skill === "defesa") && (record.collector === "action" ? !linkedIds.has(record.id) : !record.linked_action_id))
  if (!partner) return [...records, item]
  if (item.collector === "spatial") return [...records, { ...item, side: partner.side, linked_action_id: partner.id }]
  return [...records.map(record => record.id === partner.id ? { ...record, side: item.side, linked_action_id: item.id } : record), item]
}
