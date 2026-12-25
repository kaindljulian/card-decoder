import { PROPERTIES, type Card, type Property, type PropertyValue } from './card.ts'

/** One entry of the in-game history: a failed guess or a hint. */
export type Observation =
  | { kind: 'guess'; cardId: number; matches: Record<Property, boolean> }
  | { kind: 'hint'; property: Property; value: PropertyValue }

/** What the observations say about each property of the target. */
export interface Knowledge {
  /** Properties the game has revealed, by a matching guess or by a hint. */
  revealed: Map<Property, PropertyValue>
  /** Values the target does not have. */
  excluded: Map<Property, Set<PropertyValue>>
}

export function deriveKnowledge(
  observations: readonly Observation[],
  cardById: ReadonlyMap<number, Card>,
): Knowledge {
  const revealed: Knowledge['revealed'] = new Map()
  const excluded: Knowledge['excluded'] = new Map(PROPERTIES.map((p) => [p, new Set()]))

  for (const observation of observations) {
    if (observation.kind === 'hint') {
      revealed.set(observation.property, observation.value)
      continue
    }
    const card = cardById.get(observation.cardId)
    if (!card) continue
    for (const property of PROPERTIES) {
      if (observation.matches[property]) revealed.set(property, card[property])
      else excluded.get(property)!.add(card[property])
    }
  }
  return { revealed, excluded }
}

export function isCandidate(card: Card, { revealed, excluded }: Knowledge): boolean {
  return PROPERTIES.every(
    (property) =>
      (!revealed.has(property) || revealed.get(property) === card[property]) &&
      !excluded.get(property)!.has(card[property]),
  )
}
