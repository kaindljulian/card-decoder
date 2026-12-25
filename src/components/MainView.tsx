import { useEffect } from 'preact/hooks'
import { currentCard, showBlankCard } from '../state/guess.ts'
import { knowledge, solvedCard, stock } from '../state/session.ts'
import { BestGuesses } from './BestGuesses.tsx'
import { openBrowser } from './BrowserDialog.tsx'
import { GuessActions } from './GuessActions.tsx'
import { GuessCard } from './GuessCard.tsx'
import { openHintDialog } from './HintDialog.tsx'
import { History } from './History.tsx'
import { KnownProperties } from './KnownProperties.tsx'
import { challengeSummary, nextMove } from './NextMove.tsx'
import { TopBar } from './TopBar.tsx'
import './mainView.css'

function showBlankOnBackground(event: MouseEvent) {
  const target = event.target as Element
  if (!target.closest('button, a, input, label, .hero-card')) showBlankCard()
}

export function MainView() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // In a dialog, Escape only closes the dialog.
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) showBlankCard()
    }
    addEventListener('keydown', onKeyDown)
    return () => {
      removeEventListener('keydown', onKeyDown)
      // The next visit starts with the blank card again.
      showBlankCard()
    }
  }, [])

  const move = nextMove()
  const isSolved = solvedCard.value !== null
  // The blank card already has the target's frame once that is revealed.
  const frame = currentCard.value?.frame ?? knowledge.value.revealed.get('frame')
  const [base, pendulum] = frame === undefined ? [] : String(frame).split('_')
  return (
    <div
      class="table-top"
      data-frame={base}
      data-pendulum={pendulum ? '' : undefined}
      onClick={showBlankOnBackground}
    >
      <TopBar />
      <main class="grid min-h-0 grow gap-10 px-8 pb-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div class="side lg:ml-auto lg:w-full lg:max-w-sm">
          <div aria-live="polite">
            <p>{challengeSummary()}</p>
            <h2 class="mt-1 text-4xl leading-none text-balance">{move.title}</h2>
            {move.detail && <p class="mt-3 text-xl leading-snug">{move.detail}</p>}
            {move.stats && (
              <dl class="mt-3 grid grid-cols-2 gap-4">
                {move.stats.map(({ label, value }) => (
                  <div key={label} class="flex flex-col">
                    <dt class="text-base">{label}</dt>
                    <dd class="text-3xl leading-tight font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          {!isSolved && move.kind !== 'clue' && (
            <>
              <BestGuesses />
              <button type="button" class="btn self-start" onClick={openBrowser}>
                Pick another card
              </button>
            </>
          )}
        </div>

        <div class="hero-column flex flex-col justify-center gap-3 max-lg:order-first">
          <GuessCard />
          <div class="relative z-10 flex min-h-12 justify-center gap-2">
            <GuessActions class="btn-lg grow" />
          </div>
        </div>

        <div class="side lg:w-full lg:max-w-sm">
          <KnownProperties />
          {!isSolved && move.kind !== 'hint' && move.kind !== 'clue' && (
            <button
              type="button"
              class="btn self-start"
              disabled={stock.value.hints === 0}
              onClick={() => openHintDialog()}
            >
              Enter a hint
            </button>
          )}
          <History />
        </div>
      </main>
    </div>
  )
}
