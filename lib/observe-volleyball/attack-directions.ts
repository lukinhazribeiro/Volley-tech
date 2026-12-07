export type AttackDirection = "Diagonal longa" | "Diagonal média" | "Diagonal curta" | "Pingo cruzado" | "Pingo centralizado" | "Pingo paralelo" | "Paragonal" | "Reto" | "Bola de graça" | "Bola de segunda"

export const attackDirectionColors: Record<AttackDirection, string> = {
  "Paragonal": "#7c3aed",
  "Reto": "#2563eb",
  "Diagonal longa": "#dc2626",
  "Diagonal média": "#ea580c",
  "Diagonal curta": "#b45309",
  "Pingo cruzado": "#059669",
  "Pingo centralizado": "#0891b2",
  "Pingo paralelo": "#4d7c0f",
  "Bola de graça": "#db2777",
  "Bola de segunda": "#ca8a04",
}

export const unclassifiedDirectionColor = "#64748b"

/**
 * Zonas de destino exibidas na mesma orientação do mapa de origem (rede no topo):
 * lado esquerdo = 4, 7 e 5; lado direito = 2, 9 e 1.
 * Ordem: linha da frente, linha do meio e fundo, da esquerda para a direita.
 */
export const destinationZones = [4, 3, 2, 7, 8, 9, 5, 6, 1] as const

const leftSide: Partial<Record<number, AttackDirection>> = {
  5: "Diagonal longa", 7: "Diagonal média", 4: "Diagonal curta",
  3: "Pingo cruzado", 9: "Pingo paralelo", 8: "Pingo centralizado", 6: "Paragonal",
}
const rightSide: Partial<Record<number, AttackDirection>> = {
  1: "Diagonal longa", 9: "Diagonal média", 2: "Diagonal curta",
  3: "Pingo cruzado", 7: "Pingo paralelo", 8: "Pingo centralizado", 6: "Paragonal",
}
const middle: Partial<Record<number, AttackDirection>> = {
  1: "Diagonal longa", 5: "Diagonal longa", 9: "Diagonal média", 7: "Diagonal média",
  4: "Pingo cruzado", 2: "Pingo cruzado", 8: "Pingo centralizado", 6: "Reto",
}

export function attackDirection(origin: string | null, destination: number | null): AttackDirection | null {
  if (destination === null) return null
  // Ataque saindo do fundo esquerdo (P5) tem tipo próprio: para a zona 6 é bola de graça e para a zona 2 é bola de segunda.
  if (origin === "P5" && destination === 6) return "Bola de graça"
  if (origin === "P5" && destination === 2) return "Bola de segunda"
  if (origin === "P4/P5") origin = "P4"
  else if (origin === "P2/P1") origin = "P2"
  else if (origin === "P3/P6") origin = "P3"
  if (origin === "P4" || origin === "P5") return leftSide[destination] ?? null
  if (origin === "P2" || origin === "P1") return rightSide[destination] ?? null
  if (origin === "P3" || origin === "P6") return middle[destination] ?? null
  return null
}
