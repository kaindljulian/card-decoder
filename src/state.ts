import { computed, effect, signal } from '@preact/signals';
import {
    buildCardIndex,
    parseCards,
    PROPERTIES,
    type Card,
    type CardIndex,
    type Property,
    type PropertyValue,
} from './domain/cards.ts';
import {
    ATTEMPTS_PER_DAY,
    deriveKnowledge,
    HINTS_PER_DAY,
    isCandidate,
    type Observation,
    type Stock,
} from './domain/rules.ts';
import type { Advice, GuessScore } from './solver/solver.ts';
import type { WorkerRequest, WorkerResponse } from './solver/worker.ts';

// --- Catalog ---

const CSV_URL = '/monsters.csv.gz';

export const catalog = signal<CardIndex | null>(null);
export const catalogError = signal<string | null>(null);

async function fetchCsv(): Promise<string> {
    const response = await fetch(CSV_URL);
    if (!response.ok)
        throw new Error(`Failed to fetch ${CSV_URL} (${response.status})`);

    // Some servers, like the Vite dev server, send .gz files with a
    // Content-Encoding header, so the browser has already decompressed them.
    const blob = await response.blob();
    const [first, second] = new Uint8Array(
        await blob.slice(0, 2).arrayBuffer(),
    );
    if (first !== 0x1f || second !== 0x8b) return blob.text();
    return new Response(
        blob.stream().pipeThrough(new DecompressionStream('gzip')),
    ).text();
}

export async function loadCatalog() {
    catalogError.value = null;
    try {
        const cards = parseCards(await fetchCsv());
        const { compare } = new Intl.Collator('en');
        catalog.value = buildCardIndex(
            cards.sort((a, b) => compare(a.name, b.name)),
        );
    } catch (error) {
        catalogError.value =
            error instanceof Error ? error.message : String(error);
    }
}

// --- Session ---

interface Session {
    challenge: number;
    stock: Stock;
    observations: Observation[];
}

const STORAGE_KEY = 'card-decoder:session:v1';

const NEW_SESSION: Session = {
    challenge: 1,
    stock: { attempts: 4, hints: 3, loginsLeft: 8 },
    observations: [],
};

function loadSession(): Session {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) return JSON.parse(stored) as Session;
    } catch {
        // Storage is blocked or corrupt, so start over.
    }
    return NEW_SESSION;
}

export const session = signal(loadSession());

effect(() => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(session.value));
    } catch {
        // Storage is blocked or full. The session still works until the tab closes.
    }
});

export const stock = computed(() => session.value.stock);
export const observations = computed(() => session.value.observations);
/** Each challenge starts with one random property revealed for free. */
export const needsStartingClue = computed(
    () => observations.value.length === 0,
);

export const knowledge = computed(() =>
    deriveKnowledge(observations.value, catalog.value?.byId ?? new Map()),
);

export const candidates = computed<Card[]>(() => {
    const known = knowledge.value;
    return (
        catalog.value?.cards.filter((card) => isCandidate(card, known)) ?? []
    );
});

/** The card that decoded the current target, once all six properties match. */
export const solvedCard = computed<Card | null>(() => {
    const last = observations.value.at(-1);
    if (last?.kind !== 'guess' || !PROPERTIES.every((p) => last.matches[p]))
        return null;
    return catalog.value?.byId.get(last.cardId) ?? null;
});

function updateSession(change: Partial<Session>) {
    session.value = { ...session.value, ...change };
}

export function setStock(change: Partial<Stock>) {
    updateSession({ stock: { ...stock.value, ...change } });
}

/** Adds an observation and spends the attempt or hint that produced it. */
export function addObservation(observation: Observation) {
    const { attempts, hints } = stock.value;
    updateSession({
        observations: [...observations.value, observation],
        stock: {
            ...stock.value,
            attempts: Math.max(
                0,
                attempts - (observation.kind === 'guess' ? 1 : 0),
            ),
            hints: Math.max(0, hints - (observation.kind === 'hint' ? 1 : 0)),
        },
    });
}

/** Removes an entry that was put in by mistake and refunds it. */
export function removeObservation(index: number) {
    const removed = observations.value[index];
    const { attempts, hints } = stock.value;
    updateSession({
        observations: observations.value.filter((_, i) => i !== index),
        stock: {
            ...stock.value,
            attempts: attempts + (removed.kind === 'guess' ? 1 : 0),
            hints: hints + (removed.kind === 'hint' ? 1 : 0),
        },
    });
}

export function claimDailyLogin() {
    const { attempts, hints, loginsLeft } = stock.value;
    setStock({
        attempts: attempts + ATTEMPTS_PER_DAY,
        hints: hints + HINTS_PER_DAY,
        loginsLeft: Math.max(0, loginsLeft - 1),
    });
}

export function startNextChallenge() {
    updateSession({ challenge: session.value.challenge + 1, observations: [] });
}

export function resetSession() {
    session.value = NEW_SESSION;
}

// --- Solver advisor ---

/** The solver's advice, or null while it is thinking or has nothing to say. */
export const advice = signal<Advice | null>(null);

/** Keeps `advice` up to date with the session. The solver runs in a worker. */
export function startAdvisor() {
    const worker = new Worker(new URL('./solver/worker.ts', import.meta.url), {
        type: 'module',
    });
    const send = (request: WorkerRequest) => worker.postMessage(request);
    let latest = 0;

    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
        if (data.id === latest) advice.value = data.advice;
    };

    effect(() => {
        if (catalog.value) send({ kind: 'init', table: catalog.value.table });
    });

    effect(() => {
        const index = catalog.value;
        const id = ++latest;
        advice.value = null;
        if (
            !index ||
            needsStartingClue.value ||
            solvedCard.value ||
            candidates.value.length === 0
        )
            return;

        const rows = new Set(
            candidates.value.map((card) => index.groupOf.get(card.id)!),
        );
        const { revealed } = knowledge.value;
        send({
            kind: 'advise',
            id,
            request: {
                pool: Uint16Array.from(rows),
                hidden: PROPERTIES.flatMap((property, i) =>
                    revealed.has(property) ? [] : [i],
                ),
                stock: stock.value,
            },
        });
    });
}

// --- Current guess ---

export interface Suggestion extends GuessScore {
    card: Card;
}

export const suggestions = computed<Suggestion[]>(() => {
    const groups = catalog.value?.groups;
    if (!groups || !advice.value) return [];
    return advice.value.guesses.map((guess) => ({
        ...guess,
        card: groups[guess.row][0],
    }));
});

const pickedCard = signal<Card | null>(null);
const marks = signal<ReadonlySet<Property>>(new Set());

export function showCard(card: Card) {
    if (pickedCard.value === card) return;
    pickedCard.value = card;
    marks.value = new Set();
}

/** Shows what is known about the target. */
export function showBlankCard() {
    pickedCard.value = null;
    marks.value = new Set();
}

// Every change to the history ends the current guess.
effect(() => {
    void observations.value;
    showBlankCard();
});

/** The card on show: the player's pick, or the answer once it is decoded. */
export const currentCard = computed<Card | null>(
    () => solvedCard.value ?? pickedCard.value,
);

interface Slot {
    property: Property;
    value: PropertyValue;
    isMatch: boolean;
    /** The history already decides whether this matches. */
    isLocked: boolean;
}

/** The six properties, comparing the target with the current card. */
export const slots = computed<Slot[]>(() => {
    const card = currentCard.value;
    if (!card) return [];
    const { revealed, excluded } = knowledge.value;
    return PROPERTIES.map((property) => {
        const value = card[property];
        const isKnown = revealed.has(property);
        const isLocked = isKnown || excluded.get(property)!.has(value);
        return {
            property,
            value,
            isLocked,
            isMatch: isKnown
                ? revealed.get(property) === value
                : !isLocked && marks.value.has(property),
        };
    });
});

export function toggleMatch(property: Property) {
    const slot = slots.value.find((s) => s.property === property);
    if (!slot || slot.isLocked) return;
    const next = new Set(marks.value);
    if (slot.isMatch) next.delete(property);
    else next.add(property);
    marks.value = next;
}

function submit(isMatch: (slot: Slot) => boolean) {
    const card = currentCard.value;
    if (!card) return;
    const matches = Object.fromEntries(
        slots.value.map((slot) => [slot.property, isMatch(slot)]),
    );
    addObservation({
        kind: 'guess',
        cardId: card.id,
        matches: matches as Record<Property, boolean>,
    });
}

/** Records the guess with the marked matches. */
export const confirmResult = () => submit((slot) => slot.isMatch);
/** Records the guess as the right answer. */
export const confirmDecoded = () => submit(() => true);
