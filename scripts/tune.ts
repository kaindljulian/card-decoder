/**
 * Generates src/solver/policies.json from the card CSV. Run with `npm run tune`.
 *
 * For each hint price, this plays the solver against every possible target by
 * walking its whole decision tree, so the averages are exact, not sampled. The
 * costs seen at each entropy then become the cost estimate for the next round.
 * Hint prices are independent, so each one runs in its own thread.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import {
    isMainThread,
    parentPort,
    Worker,
    workerData,
} from 'node:worker_threads';
import { buildCardIndex, parseCards } from '../src/domain/cards.ts';
import {
    ENTROPY_STEP,
    log2,
    scoreGuesses,
    scoreHint,
    type Policy,
    type Pool,
} from '../src/solver/solver.ts';

const HINT_PRICES = [
    0.3,
    0.4,
    0.5,
    0.6,
    0.7,
    0.8,
    0.9,
    1,
    1.1,
    1.2,
    1.3,
    1.4,
    1.5,
    1.6,
    1.7,
    1.8,
    1.9,
    2,
    2.2,
    Infinity,
];
const MAX_ROUNDS = 8;
/** Stops once a round improves the cost by less than this many attempts. */
const MIN_GAIN = 0.01;

const { table } = buildCardIndex(
    parseCards(readFileSync('resources/monsters.csv', 'utf8')),
);
const root = Uint16Array.from(table.weights, (_, row) => row);
const weightOf = (pool: Pool) =>
    pool.reduce((sum, row) => sum + table.weights[row], 0);

function splitByColumn(pool: Pool, column: number): Pool[] {
    const parts = new Map<number, number[]>();
    for (const row of pool) {
        const code = table.columns[column][row];
        const part = parts.get(code);
        if (part) part.push(row);
        else parts.set(code, [row]);
    }
    return Array.from(parts.values(), (rows) => Uint16Array.from(rows));
}

function poolEntropy(pool: Pool): number {
    let total = 0;
    let sum = 0;
    for (const row of pool) {
        const weight = table.weights[row];
        total += weight;
        sum += weight * log2(weight);
    }
    return total ? Math.max(0, log2(total) - sum / total) : 0;
}

interface Usage {
    attempts: number;
    hints: number;
}

/** Averages the cost per entropy step, with each node counted by how often it is reached. */
class CostFit {
    sums: number[];
    masses: number[];

    constructor(steps: number) {
        this.sums = Array(steps).fill(0);
        this.masses = Array(steps).fill(0);
    }

    add(entropy: number, cost: number, mass: number) {
        const position = entropy / ENTROPY_STEP;
        const index = Math.floor(position);
        const upper = position - index;
        for (const [i, share] of [
            [index, 1 - upper],
            [index + 1, upper],
        ]) {
            this.sums[i] += cost * mass * share;
            this.masses[i] += mass * share;
        }
    }

    /** Fills steps without data by interpolation and never lets the cost decrease. */
    toCosts(): number[] {
        const known: [number, number][] = [[0, 1]];
        for (let i = 1; i < this.sums.length; i++) {
            if (this.masses[i] > 0)
                known.push([i, this.sums[i] / this.masses[i]]);
        }
        const costs = this.sums.map((_, i) => {
            const next = known.findIndex(([step]) => step >= i);
            if (next === 0) return known[0][1];
            if (next < 0) return known.at(-1)![1];
            const [x0, y0] = known[next - 1];
            const [x1, y1] = known[next];
            return y0 + ((y1 - y0) * (i - x0)) / (x1 - x0);
        });
        for (let i = 1; i < costs.length; i++)
            costs[i] = Math.max(costs[i], costs[i - 1]);
        return costs;
    }
}

interface StateNode {
    usage: Usage;
    entropy: number;
    edges: [StateNode, number][];
    mass: number;
}

function play(
    costs: number[],
    hintPrice: number,
): { usage: Usage; fit: CostFit } {
    const memo = new Map<string, StateNode>();
    const order: StateNode[] = [];

    function solve(pool: Pool, hidden: number[]): StateNode | null {
        if (pool.length === 1) return null;

        const key = `${pool.join(',')}|${hidden.join('')}`;
        let node = memo.get(key);
        if (node) return node;

        const total = weightOf(pool);
        const usage: Usage = { attempts: 0, hints: 0 };
        const edges: [StateNode, number][] = [];
        const visit = (part: Pool, partHidden: number[], share: number) => {
            const child = solve(part, partHidden);
            if (child) {
                usage.attempts += share * child.usage.attempts;
                usage.hints += share * child.usage.hints;
                edges.push([child, share]);
            } else {
                usage.attempts += share;
            }
        };

        const [guess] = scoreGuesses(table, pool, costs);
        const hintAfter = Number.isFinite(hintPrice)
            ? scoreHint(table, pool, hidden, costs)
            : null;

        if (hintAfter !== null && hintPrice + hintAfter < guess.cost) {
            usage.hints = 1;
            for (const column of hidden) {
                const rest = hidden.filter((other) => other !== column);
                for (const part of splitByColumn(pool, column)) {
                    visit(part, rest, weightOf(part) / total / hidden.length);
                }
            }
        } else {
            usage.attempts = 1;
            const parts = new Map<number, number[]>();
            for (const row of pool) {
                if (row === guess.row) continue;
                let pattern = 0;
                table.columns.forEach((column, i) => {
                    if (column[row] === column[guess.row]) pattern |= 1 << i;
                });
                const part = parts.get(pattern);
                if (part) part.push(row);
                else parts.set(pattern, [row]);
            }
            for (const [pattern, rows] of parts) {
                const part = Uint16Array.from(rows);
                const rest = hidden.filter(
                    (column) => !(pattern & (1 << column)),
                );
                visit(part, rest, weightOf(part) / total);
            }
        }

        node = { usage, entropy: poolEntropy(pool), edges, mass: 0 };
        memo.set(key, node);
        order.push(node);
        return node;
    }

    // Every challenge starts with one uniformly random property already revealed for free.
    const allColumns = table.columns.map((_, i) => i);
    const rootTotal = weightOf(root);
    const usage: Usage = { attempts: 0, hints: 0 };
    for (const column of allColumns) {
        const rest = allColumns.filter((other) => other !== column);
        for (const part of splitByColumn(root, column)) {
            const share = weightOf(part) / rootTotal / allColumns.length;
            const child = solve(part, rest);
            if (child) {
                usage.attempts += share * child.usage.attempts;
                usage.hints += share * child.usage.hints;
                child.mass += share;
            } else {
                usage.attempts += share;
            }
        }
    }

    const fit = new CostFit(costs.length);
    // Reverse post-order visits every parent before its children, so each node's
    // mass includes every path that reaches it through the memoized DAG.
    for (let i = order.length - 1; i >= 0; i--) {
        const node = order[i];
        const cost =
            node.usage.attempts +
            (node.usage.hints ? node.usage.hints * hintPrice : 0);
        fit.add(node.entropy, cost, node.mass);
        for (const [child, share] of node.edges)
            child.mass += node.mass * share;
    }
    return { usage, fit };
}

function tune(hintPrice: number): Policy {
    const rootEntropy = poolEntropy(root);
    const steps = Math.ceil(rootEntropy / ENTROPY_STEP) + 2;
    let costs = Array.from(
        { length: steps },
        (_, i) => 1 + (i * ENTROPY_STEP) / 4,
    );
    let best: { usage: Usage; costs: number[]; total: number } | undefined;

    for (let round = 0; round < MAX_ROUNDS; round++) {
        const { usage, fit } = play(costs, hintPrice);
        const total =
            usage.attempts + (usage.hints ? usage.hints * hintPrice : 0);
        console.log(
            `price ${hintPrice} round ${round}: ${usage.attempts.toFixed(3)} attempts, ` +
                `${usage.hints.toFixed(3)} hints, cost ${total.toFixed(3)}`,
        );
        const gain = best ? best.total - total : Infinity;
        if (gain > 0) best = { usage, costs, total };
        if (gain < MIN_GAIN) break;
        costs = fit.toCosts();
    }

    const round = (n: number) => Math.round(n * 1000) / 1000;
    return {
        // JSON has no Infinity, so "never use hints" is stored as a very high price.
        hintPrice: Number.isFinite(hintPrice) ? hintPrice : 99,
        attemptsPerCard: round(best!.usage.attempts),
        hintsPerCard: round(best!.usage.hints),
        costByEntropy: best!.costs.map(round),
    };
}

function tuneInThread(hintPrice: number): Promise<Policy> {
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), {
            workerData: hintPrice,
        });
        worker.once('message', resolve);
        worker.once('error', reject);
    });
}

if (isMainThread) {
    // Leaves some cores free, so the computer stays usable.
    const threads = Math.max(1, Math.floor(availableParallelism() * 0.75));
    const policies: Policy[] = [];
    const queue = [...HINT_PRICES.entries()];
    await Promise.all(
        Array.from({ length: threads }, async () => {
            for (let job = queue.shift(); job; job = queue.shift()) {
                policies[job[0]] = await tuneInThread(job[1]);
            }
        }),
    );
    writeFileSync('src/solver/policies.json', `${JSON.stringify(policies)}\n`);
} else {
    parentPort!.postMessage(tune(workerData as number));
}
