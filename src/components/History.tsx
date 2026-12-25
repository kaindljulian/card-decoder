import { PROPERTIES } from '../domain/card.ts'
import { formatValue, PROPERTY_LABELS } from '../domain/format.ts'
import type { Observation } from '../domain/observations.ts'
import { catalog } from '../state/catalog.ts'
import { observations, removeObservation } from '../state/session.ts'
import { PropertyIcon } from './PropertyIcon.tsx'
import { YgoCard } from './ygo/YgoCard.tsx'

function observationCard(observation: Observation) {
  return observation.kind === 'guess' ? catalog.value?.byId.get(observation.cardId) : undefined
}

/** For each property: the value to show, and whether it matched the target. */
function observationCells(observation: Observation) {
  const card = observationCard(observation)
  return PROPERTIES.map((property) => {
    if (observation.kind === 'guess') {
      return { property, value: card?.[property], isMatch: observation.matches[property] }
    }
    const isMatch = observation.property === property
    return { property, value: isMatch ? observation.value : undefined, isMatch }
  })
}

/** Guesses and hints for the current target, in the order they were made. */
export function History() {
  if (observations.value.length === 0) return null
  return (
    <section class="flex min-h-0 flex-col">
      <h2 class="mb-2 text-2xl">History</h2>
      <ol class="flex min-h-0 flex-col gap-2 overflow-y-auto pr-1">
        {observations.value.map((observation, index) => {
          const card = observationCard(observation)
          const title = card?.name ?? (observation.kind === 'clue' ? 'Starting clue' : 'Hint')
          return (
            <li key={index} class="flex items-center gap-3">
              <div class="w-9 shrink-0">
                {card ? <YgoCard card={card} /> : <div class="aspect-59/86 rounded-sm bg-[#1d9a7e]" />}
              </div>
              <div class="min-w-0 grow">
                <p class={`truncate leading-tight font-bold ${card ? 'card-name text-lg' : ''}`}>{title}</p>
                <div class="mt-1 flex gap-1">
                  {observationCells(observation).map(({ property, value, isMatch }) => (
                    <span
                      key={property}
                      title={`${PROPERTY_LABELS[property]}${value === undefined ? '' : ` ${formatValue(property, value)}`}`}
                      class={`grid size-7 place-items-center rounded ${isMatch ? 'bg-success text-success-content' : 'bg-black/35'}`}
                    >
                      <PropertyIcon property={property} class="size-4" />
                    </span>
                  ))}
                </div>
              </div>
              <button type="button" class="link text-sm" aria-label={`Remove entry ${index + 1}, ${title}`} onClick={() => removeObservation(index)}>
                Remove
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
