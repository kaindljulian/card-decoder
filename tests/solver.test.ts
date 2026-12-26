import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
    buildCardIndex,
    parseCards,
    PROPERTIES,
    type Card,
    type Property,
} from '../src/domain/cards.ts';
import {
    deriveKnowledge,
    isCandidate,
    type Observation,
    type Stock,
} from '../src/domain/rules.ts';
import policies from '../src/solver/policies.json' with { type: 'json' };
import { advise, choosePolicy, costOf } from '../src/solver/solver.ts';

const cards = parseCards(readFileSync('resources/monsters.csv', 'utf8'));
const index = buildCardIndex(cards);
const fullPool = () => Uint16Array.from(index.table.weights, (_, row) => row);

function compare(guess: Card, target: Card) {
    return Object.fromEntries(
        PROPERTIES.map((p) => [p, guess[p] === target[p]]),
    ) as Record<Property, boolean>;
}

test('parses quoted names, "?" stats and Links without DEF', () => {
    const header = 'id,name,frame,attribute,level,type,atk,def,md,arrows';
    const [quoted, link, ...rest] = parseCards(
        `${header}\n1,"A, ""B""",effect,DARK,4,Fiend,-1,0,1,\n2,C,link,WIND,2,Beast,100,,1,R B\n3,D,effect,DARK,4,Fiend,0,0,0,\n`,
    );
    assert.equal(quoted.name, 'A, "B"');
    assert.equal(quoted.atk, -1);
    assert.equal(quoted.arrows, undefined);
    assert.equal(link.def, null);
    assert.deepEqual(link.arrows, ['R', 'B']);
    assert.equal(rest.length, 0, 'cards outside Master Duel are dropped');
});

test('a hint of ATK 500 leaves the 322 cards the game shows', () => {
    const known = deriveKnowledge(
        [{ kind: 'hint', property: 'atk', value: 500 }],
        index.byId,
    );
    assert.equal(cards.filter((card) => isCandidate(card, known)).length, 322);
});

test('a free starting clue reveals a property just like a hint', () => {
    const known = deriveKnowledge(
        [{ kind: 'clue', property: 'atk', value: 500 }],
        index.byId,
    );
    assert.equal(known.revealed.get('atk'), 500);
    assert.equal(cards.filter((card) => isCandidate(card, known)).length, 322);
});

test('following the advice decodes the target without running out', () => {
    // Spread over the whole list, and the same on every run.
    for (let i = 0; i < 25; i++) {
        const target = cards[Math.floor(((i + 0.5) * cards.length) / 25)];
        const stock = { attempts: 12, hints: 4, loginsLeft: 0 };
        const observations: Observation[] = [];
        let solved = false;

        while (!solved) {
            const known = deriveKnowledge(observations, index.byId);
            const candidates = cards.filter((card) => isCandidate(card, known));
            assert.ok(
                candidates.includes(target),
                `${target.name} was ruled out`,
            );

            const pool = Uint16Array.from(
                new Set(candidates.map((c) => index.groupOf.get(c.id)!)),
            );
            const hidden = PROPERTIES.flatMap((p, column) =>
                known.revealed.has(p) ? [] : [column],
            );
            const advice = advise(index.table, { pool, hidden, stock });
            assert.notEqual(
                advice.action,
                'wait',
                `ran out of attempts on ${target.name}`,
            );

            if (advice.action === 'hint') {
                const property =
                    PROPERTIES[
                        hidden[(i + observations.length) % hidden.length]
                    ];
                observations.push({
                    kind: 'hint',
                    property,
                    value: target[property],
                });
                stock.hints--;
            } else {
                const [guess] = index.groups[advice.guesses[0].row];
                const matches = compare(guess, target);
                observations.push({ kind: 'guess', cardId: guess.id, matches });
                stock.attempts--;
                solved = PROPERTIES.every((p) => matches[p]);
            }
        }
    }
});

test('waits for the next hint if that beats guessing', () => {
    // The best opening guess matched only Frame and Attribute.
    const stock = { attempts: 4, hints: 0, loginsLeft: 3 };
    const all = { pool: fullPool(), hidden: [0, 1, 2, 3, 4, 5], stock };
    const [opening] = index.groups[advise(index.table, all).guesses[0].row];
    const matches = {
        frame: true,
        attribute: true,
        level: false,
        type: false,
        atk: false,
        def: false,
    };
    const known = deriveKnowledge(
        [{ kind: 'guess', cardId: opening.id, matches }],
        index.byId,
    );
    const rows = cards
        .filter((c) => isCandidate(c, known))
        .map((c) => index.groupOf.get(c.id)!);
    const request = {
        pool: Uint16Array.from(new Set(rows)),
        hidden: [2, 3, 4, 5],
    };
    const actionFor = (stock: Stock) =>
        advise(index.table, { ...request, stock }).action;

    // The total is 16 attempts and 3 hints in the first two cases.
    assert.equal(actionFor(stock), 'wait');
    assert.equal(actionFor({ attempts: 8, hints: 1, loginsLeft: 2 }), 'hint');
    assert.equal(
        actionFor({ attempts: 16, hints: 0, loginsLeft: 0 }),
        'guess',
        'no hint will come',
    );
});

test('uses every hint before the last attempt', () => {
    const known = deriveKnowledge(
        [{ kind: 'hint', property: 'atk', value: 500 }],
        index.byId,
    );
    const rows = cards
        .filter((c) => isCandidate(c, known))
        .map((c) => index.groupOf.get(c.id)!);
    const request = {
        pool: Uint16Array.from(new Set(rows)),
        hidden: [0, 1, 2, 3, 5],
    };
    const last = { attempts: 1, loginsLeft: 0 };
    assert.equal(
        advise(index.table, { ...request, stock: { ...last, hints: 1 } })
            .action,
        'hint',
    );

    const { action, guesses } = advise(index.table, {
        ...request,
        stock: { ...last, hints: 0 },
    });
    assert.equal(action, 'guess');
    assert.ok(
        guesses.every((guess) => guess.solveChance <= guesses[0].solveChance),
    );
});

test('uses scarce hints instead of falling back to never using hints', () => {
    assert.ok(
        choosePolicy(policies, { attempts: 12, hints: 1 }).hintsPerCard > 0,
    );
    assert.ok(
        choosePolicy(policies, { attempts: 27, hints: 1 }).hintsPerCard > 0,
    );
    assert.equal(
        choosePolicy(policies, { attempts: 12, hints: 0 }).hintsPerCard,
        0,
    );
});

test('does not recommend a hint when no attempts remain', () => {
    const res = advise(index.table, {
        pool: fullPool(),
        hidden: [0, 1, 2, 3, 4, 5],
        stock: { attempts: 0, hints: 1, loginsLeft: 0 },
    });
    assert.equal(res.action, 'wait');
    assert.equal(res.hint, null);
});

test('costOf clamps tiny negative floating-point entropy to zero', () => {
    assert.equal(costOf([1, 1.3, 1.5], -1e-16), 1);
});
