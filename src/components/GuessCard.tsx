import { useRef } from 'preact/hooks'
import { formatValue, PROPERTY_LABELS } from '../domain/format.ts'
import { currentCard, slots, toggleMatch } from '../state/guess.ts'
import { knowledge, solvedCard } from '../state/session.ts'
import { Card3D } from './ygo/Card3D.tsx'
import { YgoCard, type RenderPart } from './ygo/YgoCard.tsx'

/** Turns each printed property into a button that marks it as a match. */
const matchButton: RenderPart = (property, content) => {
  const slot = slots.value.find((s) => s.property === property)!
  if (slot.value === undefined) return content
  const state = slot.isMatch ? 'is-match' : slot.isLocked ? 'is-miss' : ''
  return (
    <button
      type="button"
      class={`part ${state}`}
      aria-pressed={slot.isMatch}
      aria-label={`${PROPERTY_LABELS[property]} ${formatValue(property, slot.value)} matches`}
      title={PROPERTY_LABELS[property]}
      disabled={slot.isLocked}
      onClick={() => toggleMatch(property)}
    >
      {content}
    </button>
  )
}

/** The target as far as the game has revealed it. Starts out blank. */
function KnownCard() {
  return <YgoCard card={Object.fromEntries(knowledge.value.revealed)} />
}

/** The card to guess. While there is none, its other side shows what is known about the target. */
export function GuessCard() {
  const card = currentCard.value
  // Stays on the front while the card turns over, so it does not go blank.
  const lastCard = useRef(card)
  if (card) lastCard.current = card
  const front = lastCard.current

  return (
    <Card3D class="hero-card" flipped={!card} back={<KnownCard />}>
      {front && <YgoCard card={front} large part={solvedCard.value ? undefined : matchButton} />}
    </Card3D>
  )
}
