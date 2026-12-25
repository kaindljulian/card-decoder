import { advice } from '../state/advice.ts'
import { currentCard, showCard, suggestions, type Suggestion } from '../state/guess.ts'
import {
  candidates,
  claimDailyLogin,
  needsStartingClue,
  session,
  solvedCard,
  startNextChallenge,
  stock,
} from '../state/session.ts'
import { openClueDialog, openHintDialog } from './HintDialog.tsx'

const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 })
const count = new Intl.NumberFormat('en', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })

export const formatChance = (chance: number) =>
  chance === 0 ? 'Probe' : chance < 0.001 ? '<0.1%' : percent.format(chance)
export const formatLeft = (left: number) => (left < 10 ? decimal : count).format(left)

export function challengeSummary(): string {
  const { length } = candidates.value
  const cards = `${length.toLocaleString('en')} ${length === 1 ? 'card' : 'cards'} possible`
  return cards
}

interface Stat {
  label: string
  value: string
}

function guessStats({ solveChance, expectedLeft }: Suggestion): Stat[] {
  const chance = { label: 'Chance to be right', value: solveChance === 0 ? '0%' : formatChance(solveChance) }
  if (solveChance === 1) return [chance]
  // An average over every answer the target can still be, so rarely a whole number.
  return [chance, { label: 'Average left if wrong', value: formatLeft(expectedLeft) }]
}

interface Move {
  kind: 'solved' | 'broken' | 'clue' | 'thinking' | 'guess' | 'choose' | 'hint' | 'wait'
  title: string
  detail?: string
  /** Shown in place of the detail. */
  stats?: Stat[]
}

/** What the player should do next, in words. */
export function nextMove(): Move {
  if (solvedCard.value) {
    return { kind: 'solved', title: 'Decoded!', detail: `The card was ${solvedCard.value.name}.` }
  }
  if (candidates.value.length === 0) {
    return {
      kind: 'broken',
      title: 'No card fits',
      detail: 'One entry in the history is wrong. Remove it to continue.',
    }
  }
  if (needsStartingClue.value) {
    return {
      kind: 'clue',
      title: 'Enter the starting clue',
      detail: 'Each challenge starts with one revealed property for free.',
    }
  }
  const current = advice.value
  if (!current) return { kind: 'thinking', title: 'Calculating', detail: 'Comparing every card.' }

  const card = currentCard.value
  if (card) {
    const suggestion = suggestions.value.find((s) => s.card === card)
    const title = `Guess ${card.name}`
    if (suggestion) return { kind: 'guess', title, stats: guessStats(suggestion) }
    return {
      kind: 'guess',
      title,
      detail: 'Not one of the top guesses. Mark what matched if you played it.',
    }
  }
  if (current.action === 'guess') {
    const [best] = suggestions.value
    return { kind: 'choose', title: 'Pick a card', detail: `The best guess on average is ${best.card.name}.` }
  }
  if (current.action === 'hint') {
    const saves = Math.max(0, current.hint!.saves).toFixed(1)
    return {
      kind: 'hint',
      title: 'Use a hint',
      detail: `It saves about ${saves} attempts. With your stock, that is worth it.`,
    }
  }
  if (stock.value.attempts > 0) {
    const saves = Math.max(0, current.hint!.saves).toFixed(1)
    return {
      kind: 'wait',
      title: 'Wait for the next hint',
      detail: `Your next daily login brings a hint that saves about ${saves} attempts. The attempts you have now carry over.`,
    }
  }
  return {
    kind: 'wait',
    title: 'No attempts left',
    detail: 'Log in to the game tomorrow, then add your daily login here.',
  }
}

/** The one button that goes with the next move, unless it is to guess. */
export function NextMoveButton({ class: className = '' }: { class?: string }) {
  const { kind } = nextMove()
  const button = `btn btn-primary ${className}`
  if (kind === 'solved') {
    return (
      <button type="button" class={button} onClick={startNextChallenge}>
        Start challenge {session.value.challenge + 1}
      </button>
    )
  }
  if (kind === 'clue') {
    return (
      <button type="button" class={button} onClick={() => openClueDialog()}>
        Enter starting clue
      </button>
    )
  }
  if (kind === 'choose') {
    return (
      <button
        type="button"
        class={button}
        onClick={() => showCard(suggestions.value[0].card)}
      >
        Show the best guess
      </button>
    )
  }
  if (kind === 'hint') {
    return (
      <button type="button" class={button} onClick={() => openHintDialog()}>
        Enter the hint
      </button>
    )
  }
  if (kind === 'wait' && stock.value.loginsLeft > 0) {
    return (
      <button type="button" class={button} onClick={claimDailyLogin}>
        Add daily login
      </button>
    )
  }
  return null
}
