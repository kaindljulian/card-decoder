import { computed, signal } from '@preact/signals'
import { PROPERTIES, type Card, type Property, type PropertyValue } from '../domain/card.ts'
import { catalog } from './catalog.ts'
import { candidates } from './session.ts'

export type SortKey = 'name' | 'level' | 'atk' | 'def'
export type Filters = Partial<Record<Property, PropertyValue>>

export const query = signal('')
/** Hides cards that the history rules out, like the in-game Filter button. */
export const onlyCandidates = signal(true)
export const filters = signal<Filters>({})
export const sortKey = signal<SortKey>('name')

export function setFilter(property: Property, value: PropertyValue | undefined) {
  const next = { ...filters.value }
  if (value === undefined) delete next[property]
  else next[property] = value
  filters.value = next
}

/** Links have no DEF and sort below every other card. */
const sortValue = (card: Card, key: Exclude<SortKey, 'name'>) => card[key] ?? -2

export const visibleCards = computed<Card[]>(() => {
  const source = onlyCandidates.value ? candidates.value : (catalog.value?.cards ?? [])
  const text = query.value.trim().toLowerCase()
  const active = PROPERTIES.filter((property) => property in filters.value)
  const key = sortKey.value

  const matching = source.filter(
    (card) =>
      active.every((property) => card[property] === filters.value[property]) &&
      (!text || card.name.toLowerCase().includes(text)),
  )
  // The catalog is already sorted by name, and sorting is stable.
  if (key === 'name') return matching
  return matching.sort((a, b) => sortValue(b, key) - sortValue(a, key))
})

/** Distinct values of a property, in a sensible order for a dropdown. */
export function distinctValues(cards: readonly Card[], property: Property): PropertyValue[] {
  return [...new Set(cards.map((card) => card[property]))].sort((a, b) =>
    typeof a === 'string' && typeof b === 'string'
      ? a.localeCompare(b, 'en')
      : Number(a ?? -2) - Number(b ?? -2),
  )
}
