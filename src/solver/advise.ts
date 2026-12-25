import { ATTEMPTS_PER_DAY, HINTS_PER_DAY, type Stock } from '../domain/event.ts'
import { scoreGuesses, scoreHint, type GuessScore } from './evaluate.ts'
import policies from './policies.json' with { type: 'json' }
import { choosePolicy } from './policy.ts'
import type { Pool, SolverTable } from './table.ts'

export interface AdviceRequest {
  pool: Pool
  /** Columns the game has not revealed yet. */
  hidden: number[]
  stock: Stock
}

export interface HintAdvice {
  /** Attempts a hint saves on average if used now. */
  saves: number
  /** Attempts a hint has to save to be worth spending, given the stock. */
  price: number
  expectedLeft: number
}

export interface Advice {
  action: 'guess' | 'hint' | 'wait'
  /** Best guesses first. */
  guesses: GuessScore[]
  /** Null if no hint is in stock or still to come, or nothing is left to reveal. */
  hint: HintAdvice | null
}

const GUESS_COUNT = 6

export function advise(table: SolverTable, { pool, hidden, stock }: AdviceRequest): Advice {
  const budget = {
    attempts: stock.attempts + stock.loginsLeft * ATTEMPTS_PER_DAY,
    hints: stock.hints + stock.loginsLeft * HINTS_PER_DAY,
  }
  const policy = choosePolicy(policies, budget)
  const costs = policy.costByEntropy

  const isLastAttempt = budget.attempts === 1
  const guesses = scoreGuesses(table, pool, costs)
  const bestGuessCost = guesses[0].cost
  // Narrowing the pool is pointless without another attempt to use it.
  if (isLastAttempt) guesses.sort((a, b) => b.solveChance - a.solveChance)

  const hintScore =
    budget.attempts > 0 && budget.hints > 0 && pool.length > 1
      ? scoreHint(table, pool, hidden, costs, policy.hintPrice)
      : null
  const hint = hintScore && {
    saves: bestGuessCost - (hintScore.cost - policy.hintPrice),
    price: policy.hintPrice,
    expectedLeft: hintScore.expectedLeft,
  }

  let action: Advice['action'] = stock.attempts > 0 ? 'guess' : 'wait'
  if (hint && (isLastAttempt || hint.saves > hint.price)) {
    // Stock carries over, so waiting for the next login's hint costs nothing.
    action = stock.hints > 0 ? 'hint' : 'wait'
  }

  return { action, guesses: guesses.slice(0, GUESS_COUNT), hint }
}
