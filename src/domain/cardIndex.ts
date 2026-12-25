import { PROPERTIES, type Card, type PropertyValue } from './card.ts'
import type { SolverTable } from '../solver/table.ts'

/**
 * Cards that share all six properties. The event accepts any of them as the
 * answer, so the solver treats a group as one target.
 */
export type CardGroup = Card[]

export interface CardIndex {
  cards: Card[]
  byId: Map<number, Card>
  groups: CardGroup[]
  /** Group index of each card, by card id. */
  groupOf: Map<number, number>
  /** The groups as small integer codes, for the solver. */
  table: SolverTable
}

export function buildCardIndex(cards: Card[]): CardIndex {
  const groups: CardGroup[] = []
  const groupOf = new Map<number, number>()
  const groupByKey = new Map<string, number>()

  for (const card of cards) {
    const key = PROPERTIES.map((property) => card[property]).join('|')
    let index = groupByKey.get(key)
    if (index === undefined) {
      index = groups.length
      groupByKey.set(key, index)
      groups.push([])
    }
    groups[index].push(card)
    groupOf.set(card.id, index)
  }

  const columns = PROPERTIES.map((property) => {
    const codes = new Map<PropertyValue, number>()
    return Uint8Array.from(groups, ([card]) => {
      const value = card[property]
      let code = codes.get(value)
      if (code === undefined) {
        code = codes.size
        if (code > 255) throw new Error(`Too many distinct ${property} values`)
        codes.set(value, code)
      }
      return code
    })
  })

  return {
    cards,
    byId: new Map(cards.map((card) => [card.id, card])),
    groups,
    groupOf,
    table: { columns, weights: Uint16Array.from(groups, (group) => group.length) },
  }
}
