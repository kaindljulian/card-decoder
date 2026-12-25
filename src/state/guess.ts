import { computed, effect, signal } from '@preact/signals'
import { PROPERTIES, type Card, type Property, type PropertyValue } from '../domain/card.ts'
import type { GuessScore } from '../solver/evaluate.ts'
import { advice } from './advice.ts'
import { catalog } from './catalog.ts'
import { candidates, knowledge, observations, recordGuess, solvedCard, stock } from './session.ts'

export interface Suggestion extends GuessScore {
  card: Card
  /** Cards that count as the same answer, without `card` itself. */
  twins: number
}

export const suggestions = computed<Suggestion[]>(() => {
  const groups = catalog.value?.groups
  if (!groups || !advice.value) return []
  return advice.value.guesses.map((guess) => {
    const cards = groups[guess.row]
    return { ...guess, card: cards[0], twins: cards.length - 1 }
  })
})

/** What the big card shows. Only a pick by the player turns the blank card over. */
type View = { kind: 'blank' } | { kind: 'card'; card: Card }

const view = signal<View>({ kind: 'blank' })

export function showCard(card: Card) {
  view.value = { kind: 'card', card }
}

/** Shows what is known about the target. */
export function showBlankCard() {
  view.value = { kind: 'blank' }
}

// Every change to the history ends the current guess.
effect(() => {
  void observations.value
  showBlankCard()
})

/** The card on show: the player's pick, or the answer once it is decoded. */
export const currentCard = computed<Card | null>(
  () => solvedCard.value ?? (view.value.kind === 'card' ? view.value.card : null),
)

const marks = signal<{ cardId: number; matches: Partial<Record<Property, boolean>> }>({
  cardId: 0,
  matches: {},
})

export interface Slot {
  property: Property
  /** The target's value, if the game has revealed it. */
  known: PropertyValue | undefined
  /** The current card's value. */
  value: PropertyValue | undefined
  isMatch: boolean
  /** The history already decides whether this matches. */
  isLocked: boolean
}

/** The six properties, comparing the target with the current card. */
export const slots = computed<Slot[]>(() => {
  const card = currentCard.value
  const { revealed, excluded } = knowledge.value
  return PROPERTIES.map((property) => {
    const known = revealed.get(property)
    if (!card) return { property, known, value: undefined, isMatch: false, isLocked: true }

    const value = card[property]
    const isKnown = revealed.has(property)
    const isLocked = isKnown || excluded.get(property)!.has(value)
    const marked = marks.value.cardId === card.id && marks.value.matches[property] === true
    return { property, known, value, isLocked, isMatch: isKnown ? known === value : !isLocked && marked }
  })
})

export function toggleMatch(property: Property) {
  const card = currentCard.value
  const slot = slots.value.find((s) => s.property === property)!
  if (!card || slot.isLocked) return
  const matches = marks.value.cardId === card.id ? marks.value.matches : {}
  marks.value = { cardId: card.id, matches: { ...matches, [property]: !slot.isMatch } }
}

function submit(isMatch: (slot: Slot) => boolean) {
  const card = currentCard.value
  if (!card) return
  const matches = Object.fromEntries(slots.value.map((slot) => [slot.property, isMatch(slot)]))
  recordGuess(card.id, matches as Record<Property, boolean>)
  marks.value = { cardId: 0, matches: {} }
}

/** Records the guess with the marked matches. */
export const confirmResult = () => submit((slot) => slot.isMatch)
/** Records the guess as the right answer. */
export const confirmDecoded = () => submit(() => true)

export const canConfirm = computed(
  () => currentCard.value !== null && !solvedCard.value && stock.value.attempts > 0,
)
export const canBeTarget = computed(
  () => currentCard.value !== null && candidates.value.includes(currentCard.value),
)
