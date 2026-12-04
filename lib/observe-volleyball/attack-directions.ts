export type AttackDirection = "Paralela" | "Paragonal" | "Diagonal longa" | "Diagonal média" | "Diagonal curta" | "Pingo cruzado" | "Pingo centralizado" | "Pingo paralelo" | "Pingo lateral"

/**
 * Zonas de destino na numeração real da quadra adversária, vistas de trás de quem ataca
 * (rede no topo): a P4 enfrenta a zona 2 e a P2 enfrenta a zona 4.
 * Ordem: linha da frente, linha do meio e fundo, da esquerda para a direita.
 */
export const destinationZones = [2, 3, 4, 9, 8, 7, 1, 6, 5] as const

const leftSide: Partial<Record<number, AttackDirection>> = {
  5: "Diagonal longa", 1: "Paralela", 6: "Paragonal", 7: "Diagonal média", 4: "Diagonal curta",
  3: "Pingo cruzado", 8: "Pingo centralizado", 9: "Pingo paralelo",
}
const rightSide: Partial<Record<number, AttackDirection>> = {
  1: "Diagonal longa", 5: "Paralela", 6: "Paragonal", 9: "Diagonal média", 2: "Diagonal curta",
  3: "Pingo cruzado", 8: "Pingo centralizado", 7: "Pingo paralelo",
}
const middle: Partial<Record<number, AttackDirection>> = {
  5: "Diagonal longa", 1: "Diagonal longa", 7: "Diagonal média", 9: "Diagonal média", 6: "Paralela",
  4: "Pingo lateral", 2: "Pingo lateral", 8: "Pingo centralizado",
}

export function attackDirection(origin: string | null, destination: number | null): AttackDirection | null {
  if (destination === null) return null
  if (origin === "P4/P5") origin = "P4"
  else if (origin === "P2/P1") origin = "P2"
  else if (origin === "P3/P6") origin = "P3"
  if (origin === "P4" || origin === "P5") return leftSide[destination] ?? null
  if (origin === "P2" || origin === "P1") return rightSide[destination] ?? null
  if (origin === "P3" || origin === "P6") return middle[destination] ?? null
  return null
}
