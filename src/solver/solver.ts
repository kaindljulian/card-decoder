import {
    ATTEMPTS_PER_DAY,
    HINTS_PER_DAY,
    type Stock,
} from '../domain/rules.ts';
import policies from './policies.json' with { type: 'json' };

/** Every distinct target as integer codes, one column per property. */
export interface SolverTable {
    columns: Uint8Array[];
    /** How many cards share each row. */
    weights: Uint16Array;
}

/** Row indices of the targets that are still possible. */
export type Pool = Uint16Array;

const LOG2 = new Float64Array(1 << 16);
for (let n = 2; n < LOG2.length; n++) LOG2[n] = Math.log2(n);

/** log2 for integers below 65536. */
export function log2(n: number): number {
    return LOG2[n];
}

/** A strategy for one exchange rate between hints and attempts (`scripts/tune.ts` generates these). */
export interface Policy {
    /** What spending a hint costs, measured in attempts. */
    hintPrice: number;
    attemptsPerCard: number;
    hintsPerCard: number;
    /** Expected remaining cost of a pool, by entropy in steps of ENTROPY_STEP bits. */
    costByEntropy: number[];
}

export const ENTROPY_STEP = 0.5;

export function costOf(costs: ArrayLike<number>, entropy: number): number {
    const position = Math.max(0, entropy) / ENTROPY_STEP;
    const index = Math.min(position | 0, costs.length - 2);
    return (
        costs[index] + (costs[index + 1] - costs[index]) * (position - index)
    );
}

/** Picks the policy that solves the most cards before the budget runs out. */
export function choosePolicy(
    allPolicies: readonly Policy[],
    budget: { attempts: number; hints: number },
): Policy {
    const noHints =
        allPolicies.find((policy) => policy.hintsPerCard === 0) ??
        allPolicies.at(-1)!;
    if (budget.hints <= 0) return noHints;

    // If a policy runs out of hints first, the remaining attempts still decode cards without hints.
    const cardsSolved = (policy: Policy) => {
        const withPolicy = Math.min(
            budget.attempts / policy.attemptsPerCard,
            policy.hintsPerCard > 0
                ? budget.hints / policy.hintsPerCard
                : Infinity,
        );
        const attemptsLeft =
            budget.attempts - withPolicy * policy.attemptsPerCard;
        return withPolicy + attemptsLeft / noHints.attemptsPerCard;
    };
    return allPolicies.reduce((best, policy) =>
        cardsSolved(policy) > cardsSolved(best) ? policy : best,
    );
}

export interface GuessScore {
    row: number;
    /** Expected attempts (and priced hints) until solved, including this guess. */
    cost: number;
    /** Chance that this guess is the target. */
    solveChance: number;
    /** Expected number of candidate cards left if it is not. */
    expectedLeft: number;
}

/**
 * Drops guesses that would split the pool exactly like an earlier one.
 * Candidates come first, because only they can also be the answer.
 */
function distinctGuesses(
    table: SolverTable,
    pool: Pool,
    open: number[],
): number[] {
    const present = open.map((index) => {
        const seen = new Uint8Array(256);
        for (const row of pool) seen[table.columns[index][row]] = 1;
        return seen;
    });
    const keys = new Set<number>();
    const guesses: number[] = [];

    const add = (row: number) => {
        let key = 0;
        for (let i = 0; i < open.length; i++) {
            const code = table.columns[open[i]][row];
            key = key * 257 + (present[i][code] ? code + 1 : 0);
        }
        if (keys.has(key)) return;
        keys.add(key);
        guesses.push(row);
    };
    pool.forEach(add);
    for (let row = 0; row < table.weights.length; row++) add(row);
    return guesses;
}

/**
 * Scores guesses, best first. A guess sorts the pool into buckets by which
 * properties match, and its cost is the average cost of the bucket the target
 * lands in. Ruled-out cards are scored too, since they sometimes split better.
 */
export function scoreGuesses(
    table: SolverTable,
    pool: Pool,
    costs: ArrayLike<number>,
): GuessScore[] {
    const open = table.columns.flatMap((column, index) => {
        const first = column[pool[0]];
        return pool.some((row) => column[row] !== first) ? [index] : [];
    });
    const size = pool.length;
    const inPool = new Uint8Array(table.weights.length);
    for (const row of pool) inPool[row] = 1;

    const matchMasks = open.map((index, bit) => {
        const column = table.columns[index];
        const masks: Uint8Array[] = [];
        pool.forEach((row, j) => {
            const mask = (masks[column[row]] ??= new Uint8Array(size));
            mask[j] = 1 << bit;
        });
        return masks;
    });
    const noMask = new Uint8Array(size);
    const weights = Uint16Array.from(pool, (row) => table.weights[row]);
    const weightLogs = Float64Array.from(
        weights,
        (weight) => weight * LOG2[weight],
    );
    const total = weights.reduce((sum, weight) => sum + weight, 0);

    const allMatch = (1 << open.length) - 1;
    const bucketWeight = new Uint32Array(64);
    const bucketLogs = new Float64Array(64);

    const scores = distinctGuesses(table, pool, open).map((row): GuessScore => {
        // Columns that are already settled contribute an all-zero mask.
        const mask = (i: number) =>
            i < open.length
                ? (matchMasks[i][table.columns[open[i]][row]] ?? noMask)
                : noMask;
        const [m0, m1, m2, m3, m4, m5] = [
            mask(0),
            mask(1),
            mask(2),
            mask(3),
            mask(4),
            mask(5),
        ];

        bucketWeight.fill(0);
        bucketLogs.fill(0);
        for (let j = 0; j < size; j++) {
            const pattern = m0[j] | m1[j] | m2[j] | m3[j] | m4[j] | m5[j];
            bucketWeight[pattern] += weights[j];
            bucketLogs[pattern] += weightLogs[j];
        }

        const solved = inPool[row] ? table.weights[row] : 0;
        let cost = 0;
        let left = 0;
        for (let pattern = 0; pattern <= allMatch; pattern++) {
            const weight = bucketWeight[pattern];
            if (weight === 0 || (solved && pattern === allMatch)) continue;
            cost +=
                weight *
                costOf(costs, LOG2[weight] - bucketLogs[pattern] / weight);
            left += weight * weight;
        }
        return {
            row,
            cost: 1 + cost / total,
            solveChance: solved / total,
            expectedLeft: total > solved ? left / (total - solved) : 0,
        };
    });
    return scores.sort(
        (a, b) => a.cost - b.cost || b.solveChance - a.solveChance,
    );
}

/**
 * Expected remaining cost after revealing one of the `hidden` columns at random,
 * or null if no column is hidden. A column counts as hidden until the game shows
 * it, even if only one value is possible.
 */
export function scoreHint(
    table: SolverTable,
    pool: Pool,
    hidden: readonly number[],
    costs: ArrayLike<number>,
): number | null {
    if (hidden.length === 0) return null;

    let cost = 0;
    let total = 0;
    for (const row of pool) total += table.weights[row];

    const weights = new Uint32Array(256);
    const logs = new Float64Array(256);
    for (const column of hidden) {
        weights.fill(0);
        logs.fill(0);
        for (const row of pool) {
            const code = table.columns[column][row];
            const weight = table.weights[row];
            weights[code] += weight;
            logs[code] += weight * LOG2[weight];
        }
        for (let code = 0; code < 256; code++) {
            const weight = weights[code];
            if (weight === 0) continue;
            cost += weight * costOf(costs, LOG2[weight] - logs[code] / weight);
        }
    }
    return cost / (total * hidden.length);
}

export interface AdviceRequest {
    pool: Pool;
    /** Columns the game has not revealed yet. */
    hidden: number[];
    stock: Stock;
}

export interface Advice {
    action: 'guess' | 'hint' | 'wait';
    /** Best guesses first. */
    guesses: GuessScore[];
    /** Null if no hint is in stock or still to come, or nothing is left to reveal. */
    hint: { saves: number } | null;
}

const GUESS_COUNT = 6;

export function advise(
    table: SolverTable,
    { pool, hidden, stock }: AdviceRequest,
): Advice {
    const budget = {
        attempts: stock.attempts + stock.loginsLeft * ATTEMPTS_PER_DAY,
        hints: stock.hints + stock.loginsLeft * HINTS_PER_DAY,
    };
    const policy = choosePolicy(policies, budget);
    const costs = policy.costByEntropy;

    const isLastAttempt = budget.attempts === 1;
    const guesses = scoreGuesses(table, pool, costs);
    const bestGuessCost = guesses[0].cost;
    // Narrowing the pool is pointless without another attempt to use it.
    if (isLastAttempt) guesses.sort((a, b) => b.solveChance - a.solveChance);

    const hintAfter =
        budget.attempts > 0 && budget.hints > 0 && pool.length > 1
            ? scoreHint(table, pool, hidden, costs)
            : null;
    const hint =
        hintAfter === null ? null : { saves: bestGuessCost - hintAfter };

    let action: Advice['action'] = stock.attempts > 0 ? 'guess' : 'wait';
    if (hint && (isLastAttempt || hint.saves > policy.hintPrice)) {
        // Stock carries over, so waiting for the next login's hint costs nothing.
        action = stock.hints > 0 ? 'hint' : 'wait';
    }

    return { action, guesses: guesses.slice(0, GUESS_COUNT), hint };
}
