import { currentCard, showCard, suggestions } from '../state/guess.ts'
import { formatChance, formatLeft } from './NextMove.tsx'
import { YgoCard } from './ygo/YgoCard.tsx'

export function BestGuesses() {
  return (
    <ol class="flex flex-col gap-1">
      {suggestions.value.map(({ card, solveChance, expectedLeft }) => (
        <li key={card.id}>
          <button
            type="button"
            class={`option ${card === currentCard.value ? 'is-current' : ''}`}
            onClick={() => showCard(card)}
          >
            <YgoCard card={card} />
            <span class="min-w-0">
              <span class="card-name block truncate text-lg leading-tight font-bold">{card.name}</span>
              <span class="text-sm" title="Average number of cards left if the guess is wrong">
                {formatChance(solveChance)}, avg. {formatLeft(expectedLeft)} left
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}
