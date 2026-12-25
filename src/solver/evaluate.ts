import { costOf } from './policy.ts'
import { log2, type Pool, type SolverTable } from './table.ts'

export interface GuessScore {
  row: number
  /** Expected attempts (and priced hints) until solved, including this guess. */
  cost: number
  /** Chance that this guess is the target. */
  solveChance: number
  /** Expected number of candidate cards left if it is not. */
  expectedLeft: number
}

/** Properties, as column indices, on which the candidates still differ. */
export function openColumns(table: SolverTable, pool: Pool): number[] {
  return table.columns.flatMap((column, index) => {
    const first = column[pool[0]]
    return pool.some((row) => column[row] !== first) ? [index] : []
  })
}

/**
 * Drops guesses that would split the pool exactly like an earlier one.
 * Candidates come first, because only they can also be the answer.
 */
function distinctGuesses(table: SolverTable, pool: Pool, open: number[]): number[] {
  const present = open.map((index) => {
    const seen = new Uint8Array(256)
    for (const row of pool) seen[table.columns[index][row]] = 1
    return seen
  })
  const keys = new Set<number>()
  const guesses: number[] = []

  const add = (row: number) => {
    let key = 0
    for (let i = 0; i < open.length; i++) {
      const code = table.columns[open[i]][row]
      key = key * 257 + (present[i][code] ? code + 1 : 0)
    }
    if (keys.has(key)) return
    keys.add(key)
    guesses.push(row)
  }
  pool.forEach(add)
  for (let row = 0; row < table.weights.length; row++) add(row)
  return guesses
}

/** For each value of a column, a mask that has `bit` set where the pool has that value. */
function buildMatchMasks(column: Uint8Array, pool: Pool, bit: number): Uint8Array[] {
  const masks: Uint8Array[] = []
  pool.forEach((row, j) => {
    const mask = (masks[column[row]] ??= new Uint8Array(pool.length))
    mask[j] = bit
  })
  return masks
}

/**
 * Scores guesses, best first. A guess sorts the pool into buckets by which
 * properties match, and its cost is the average cost of the bucket the target
 * lands in. Cards that are already ruled out are scored too, since they
 * sometimes split the pool better than any candidate.
 */
export function scoreGuesses(
  table: SolverTable,
  pool: Pool,
  costs: ArrayLike<number>,
): GuessScore[] {
  const open = openColumns(table, pool)
  const size = pool.length
  const inPool = new Uint8Array(table.weights.length)
  for (const row of pool) inPool[row] = 1

  const matchMasks = open.map((index, bit) => buildMatchMasks(table.columns[index], pool, 1 << bit))
  const noMask = new Uint8Array(size)
  const weights = Uint16Array.from(pool, (row) => table.weights[row])
  const weightLogs = Float64Array.from(weights, (weight) => weight * log2(weight))
  const total = weights.reduce((sum, weight) => sum + weight, 0)

  const allMatch = (1 << open.length) - 1
  const bucketWeight = new Uint32Array(64)
  const bucketLogs = new Float64Array(64)

  const scores = distinctGuesses(table, pool, open).map((row): GuessScore => {
    // Columns that are already settled contribute an all-zero mask.
    const mask = (i: number) =>
      i < open.length ? (matchMasks[i][table.columns[open[i]][row]] ?? noMask) : noMask
    const [m0, m1, m2, m3, m4, m5] = [mask(0), mask(1), mask(2), mask(3), mask(4), mask(5)]

    bucketWeight.fill(0)
    bucketLogs.fill(0)
    for (let j = 0; j < size; j++) {
      const pattern = m0[j] | m1[j] | m2[j] | m3[j] | m4[j] | m5[j]
      bucketWeight[pattern] += weights[j]
      bucketLogs[pattern] += weightLogs[j]
    }

    const solved = inPool[row] ? table.weights[row] : 0
    let cost = 0
    let left = 0
    for (let pattern = 0; pattern <= allMatch; pattern++) {
      const weight = bucketWeight[pattern]
      if (weight === 0 || (solved && pattern === allMatch)) continue
      cost += weight * costOf(costs, log2(weight) - bucketLogs[pattern] / weight)
      left += weight * weight
    }
    return {
      row,
      cost: 1 + cost / total,
      solveChance: solved / total,
      expectedLeft: total > solved ? left / (total - solved) : 0,
    }
  })
  return scores.sort((a, b) => a.cost - b.cost || b.solveChance - a.solveChance)
}

export interface HintScore {
  /** Expected attempts (and priced hints) until solved, including this hint. */
  cost: number
  /** Expected number of candidate cards left after the hint. */
  expectedLeft: number
}

/** Splits the pool by the value of one property. */
export function splitByColumn(table: SolverTable, pool: Pool, column: number): Pool[] {
  const parts = new Map<number, number[]>()
  for (const row of pool) {
    const code = table.columns[column][row]
    const part = parts.get(code)
    if (part) part.push(row)
    else parts.set(code, [row])
  }
  return Array.from(parts.values(), (rows) => Uint16Array.from(rows))
}

/**
 * Scores a hint, which reveals one of the `hidden` columns at random. A column
 * counts as hidden until the game shows it, even if only one value is possible,
 * so a hint can turn out to be worthless.
 */
export function scoreHint(
  table: SolverTable,
  pool: Pool,
  hidden: readonly number[],
  costs: ArrayLike<number>,
  hintPrice: number,
): HintScore | null {
  if (hidden.length === 0) return null

  let cost = 0
  let left = 0
  let total = 0
  for (const row of pool) total += table.weights[row]

  for (const column of hidden) {
    const weights = new Uint32Array(256)
    const logs = new Float64Array(256)
    for (const row of pool) {
      const code = table.columns[column][row]
      const weight = table.weights[row]
      weights[code] += weight
      logs[code] += weight * log2(weight)
    }
    for (let code = 0; code < 256; code++) {
      const weight = weights[code]
      if (weight === 0) continue
      cost += weight * costOf(costs, log2(weight) - logs[code] / weight)
      left += weight * weight
    }
  }
  const scale = total * hidden.length
  return { cost: hintPrice + cost / scale, expectedLeft: left / scale }
}
