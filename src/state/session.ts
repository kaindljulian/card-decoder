import { computed, effect, signal } from '@preact/signals'
import { PROPERTIES, type Card, type Property, type PropertyValue } from '../domain/card.ts'
import { ATTEMPTS_PER_DAY, HINTS_PER_DAY, type Stock } from '../domain/event.ts'
import { deriveKnowledge, isCandidate, type Observation } from '../domain/observations.ts'
import { catalog } from './catalog.ts'

interface Session {
  challenge: number
  stock: Stock
  observations: Observation[]
}

const STORAGE_KEY = 'card-decoder:session:v1'

const NEW_SESSION: Session = {
  challenge: 1,
  stock: { attempts: 4, hints: 3, loginsLeft: 8 },
  observations: [],
}

function loadSession(): Session {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return JSON.parse(stored) as Session
  } catch {
    // Storage is blocked or corrupt, so start over.
  }
  return NEW_SESSION
}

export const session = signal(loadSession())

effect(() => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session.value))
  } catch {
    // Storage is blocked or full. The session still works until the tab closes.
  }
})

export const stock = computed(() => session.value.stock)
export const observations = computed(() => session.value.observations)
/** Each challenge starts with one random property revealed for free. */
export const needsStartingClue = computed(() => observations.value.length === 0)

export const knowledge = computed(() =>
  deriveKnowledge(observations.value, catalog.value?.byId ?? new Map()),
)

export const candidates = computed<Card[]>(() => {
  const known = knowledge.value
  return catalog.value?.cards.filter((card) => isCandidate(card, known)) ?? []
})

/** The card that decoded the current target, once all six properties match. */
export const solvedCard = computed<Card | null>(() => {
  const last = observations.value.at(-1)
  if (last?.kind !== 'guess' || !PROPERTIES.every((p) => last.matches[p])) return null
  return catalog.value?.byId.get(last.cardId) ?? null
})

function update(change: Partial<Session>) {
  session.value = { ...session.value, ...change }
}

export function setStock(change: Partial<Stock>) {
  update({ stock: { ...stock.value, ...change } })
}

/** Adds an observation and spends the attempt or hint that produced it. */
function observe(observation: Observation) {
  const { attempts, hints } = stock.value
  update({
    observations: [...observations.value, observation],
    stock: {
      ...stock.value,
      attempts: Math.max(0, attempts - (observation.kind === 'guess' ? 1 : 0)),
      hints: Math.max(0, hints - (observation.kind === 'hint' ? 1 : 0)),
    },
  })
}

export function recordGuess(cardId: number, matches: Record<Property, boolean>) {
  observe({ kind: 'guess', cardId, matches })
}

export function recordHint(property: Property, value: PropertyValue) {
  observe({ kind: 'hint', property, value })
}

/** Records the free property revealed at the start of a challenge without spending a hint. */
export function recordClue(property: Property, value: PropertyValue) {
  observe({ kind: 'clue', property, value })
}

/** Removes an entry that was put in by mistake and refunds it. */
export function removeObservation(index: number) {
  const removed = observations.value[index]
  const { attempts, hints } = stock.value
  update({
    observations: observations.value.filter((_, i) => i !== index),
    stock: {
      ...stock.value,
      attempts: attempts + (removed.kind === 'guess' ? 1 : 0),
      hints: hints + (removed.kind === 'hint' ? 1 : 0),
    },
  })
}

export function claimDailyLogin() {
  const { attempts, hints, loginsLeft } = stock.value
  setStock({
    attempts: attempts + ATTEMPTS_PER_DAY,
    hints: hints + HINTS_PER_DAY,
    loginsLeft: Math.max(0, loginsLeft - 1),
  })
}

export function startNextChallenge() {
  update({ challenge: session.value.challenge + 1, observations: [] })
}

export function resetSession() {
  session.value = NEW_SESSION
}
