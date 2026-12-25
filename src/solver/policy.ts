/**
 * A strategy for one exchange rate between hints and attempts.
 * `scripts/tune.ts` generates the policies.
 */
export interface Policy {
  /** What spending a hint costs, measured in attempts. */
  hintPrice: number
  /** Mean attempts used per solved card. */
  attemptsPerCard: number
  /** Mean hints used per solved card. */
  hintsPerCard: number
  /**
   * Expected remaining cost of a pool, by entropy. Entry i is for
   * i * ENTROPY_STEP bits, values in between are interpolated.
   */
  costByEntropy: number[]
}

export const ENTROPY_STEP = 0.5

export function costOf(costs: ArrayLike<number>, entropy: number): number {
  const position = Math.max(0, entropy) / ENTROPY_STEP
  const index = Math.min(position | 0, costs.length - 2)
  return costs[index] + (costs[index + 1] - costs[index]) * (position - index)
}

export interface Budget {
  attempts: number
  hints: number
}

/** Picks the policy that solves the most cards before the budget runs out. */
export function choosePolicy(policies: readonly Policy[], budget: Budget): Policy {
  const noHints = policies.find((policy) => policy.hintsPerCard === 0) ?? policies.at(-1)!
  if (budget.hints <= 0) return noHints

  // If a policy runs out of hints first, the remaining attempts still decode cards without hints.
  const cardsSolved = (policy: Policy) => {
    const withPolicy = Math.min(
      budget.attempts / policy.attemptsPerCard,
      policy.hintsPerCard > 0 ? budget.hints / policy.hintsPerCard : Infinity,
    )
    const attemptsLeft = budget.attempts - withPolicy * policy.attemptsPerCard
    return withPolicy + attemptsLeft / noHints.attemptsPerCard
  }
  return policies.reduce((best, policy) =>
    cardsSolved(policy) > cardsSolved(best) ? policy : best,
  )
}
