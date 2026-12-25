import { PROPERTIES, type Card, type Property } from '../domain/card.ts'
import { formatValue, PROPERTY_LABELS } from '../domain/format.ts'
import {
  distinctValues,
  filters,
  onlyCandidates,
  query,
  setFilter,
  sortKey,
  visibleCards,
  type SortKey,
} from '../state/browser.ts'
import { catalog } from '../state/catalog.ts'
import { currentCard } from '../state/guess.ts'
import { VirtualGrid } from './VirtualGrid.tsx'
import { YgoCard } from './ygo/YgoCard.tsx'
import './ygo/ygo.css'

const SORT_LABELS: Record<SortKey, string> = {
  name: 'Name',
  level: 'Level',
  atk: 'ATK',
  def: 'DEF',
}

function PropertyFilter({ property, cards }: { property: Property; cards: readonly Card[] }) {
  const values = distinctValues(cards, property)
  const active = property in filters.value ? values.indexOf(filters.value[property]!) : ''
  return (
    <select
      aria-label={PROPERTY_LABELS[property]}
      class="select select-sm"
      value={active}
      onChange={(event) => {
        const { value } = event.currentTarget
        setFilter(property, value === '' ? undefined : values[Number(value)])
      }}
    >
      <option value="">{PROPERTY_LABELS[property]}</option>
      {values.map((value, i) => (
        <option key={i} value={i}>
          {formatValue(property, value)}
        </option>
      ))}
    </select>
  )
}

interface Props {
  onPick: (card: Card) => void
}

function CardTile({ card, onPick }: Props & { card: Card }) {
  const isSelected = currentCard.value === card
  return (
    <button
      type="button"
      title={card.name}
      class={`m-1 min-w-0 cursor-pointer rounded-sm ${isSelected ? 'outline-primary outline-3 outline-offset-1' : 'hover:brightness-115'}`}
      onClick={() => onPick(card)}
    >
      <YgoCard card={card} />
      <span class="mt-1 block truncate text-xs">{card.name}</span>
    </button>
  )
}

/** Right panel: search, filter and pick a card. */
export function CardBrowser({ onPick }: Props) {
  const cards = catalog.value!.cards
  return (
    <div class="flex h-full flex-col gap-2">
      <input
        type="search"
        class="input input-sm w-full shrink-0"
        placeholder="Text search"
        aria-label="Search cards by name"
        value={query.value}
        onInput={(event) => (query.value = event.currentTarget.value)}
      />
      <div class="grid grid-cols-3 gap-1">
        {PROPERTIES.map((property) => (
          <PropertyFilter key={property} property={property} cards={cards} />
        ))}
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label class="flex items-center gap-2">
          <input
            type="checkbox"
            class="toggle toggle-sm"
            checked={onlyCandidates.value}
            onChange={(event) => (onlyCandidates.value = event.currentTarget.checked)}
          />
          Only candidates
        </label>
        <button
          type="button"
          class="btn btn-xs"
          onClick={() => {
            query.value = ''
            filters.value = {}
          }}
        >
          Clear
        </button>
        <select
          aria-label="Sort by"
          class="select select-sm w-auto"
          value={sortKey.value}
          onChange={(event) => (sortKey.value = event.currentTarget.value as SortKey)}
        >
          {Object.entries(SORT_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              Sort: {label}
            </option>
          ))}
        </select>
      </div>
      <p class="text-center font-bold" role="status">
        {visibleCards.value.length}/{cards.length}
      </p>
      <VirtualGrid items={visibleCards.value} minColumnWidth={92} rowHeight={(width) => ((width - 8) * 86) / 59 + 30}>
        {(card) => <CardTile key={card.id} card={card} onPick={onPick} />}
      </VirtualGrid>
    </div>
  )
}
