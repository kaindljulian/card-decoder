import { canBeTarget, canConfirm, confirmDecoded, confirmResult, currentCard, slots } from '../state/guess.ts'
import { solvedCard } from '../state/session.ts'
import { NextMoveButton } from './NextMove.tsx'

/** Buttons that finish the current step: confirm a guess, enter a hint, or move on. */
export function GuessActions({ class: className = '' }: { class?: string }) {
  if (!currentCard.value || solvedCard.value) return <NextMoveButton class={className} />
  const matches = slots.value.filter((slot) => slot.isMatch).length
  return (
    <>
      <button
        type="button"
        class={`btn btn-primary ${className}`}
        disabled={!canConfirm.value || matches === slots.value.length}
        onClick={confirmResult}
      >
        Confirm {matches} {matches === 1 ? 'match' : 'matches'}
      </button>
      <button
        type="button"
        class={`btn btn-success ${className}`}
        disabled={!canConfirm.value || !canBeTarget.value}
        onClick={confirmDecoded}
      >
        Decoded!
      </button>
    </>
  )
}
