/** Every distinct target as integer codes, one column per property. */
export interface SolverTable {
  columns: Uint8Array[]
  /** How many cards share each row. */
  weights: Uint16Array
}

/** Row indices of the targets that are still possible. */
export type Pool = Uint16Array

export function fullPool(table: SolverTable): Pool {
  return Uint16Array.from(table.weights, (_, row) => row)
}

const LOG2 = new Float64Array(1 << 16)
for (let n = 2; n < LOG2.length; n++) LOG2[n] = Math.log2(n)

/** log2 for integers below 65536. */
export function log2(n: number): number {
  return LOG2[n]
}

/** Uncertainty about the target in bits, if every card is equally likely. */
export function poolEntropy(table: SolverTable, pool: Pool): number {
  let total = 0
  let sum = 0
  for (const row of pool) {
    const weight = table.weights[row]
    total += weight
    sum += weight * LOG2[weight]
  }
  return total ? Math.max(0, LOG2[total] - sum / total) : 0
}
