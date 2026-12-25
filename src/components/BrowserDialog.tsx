import { signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import type { Card } from '../domain/card.ts'
import { showCard } from '../state/guess.ts'
import { CardBrowser } from './CardBrowser.tsx'

const isOpen = signal(false)
export const openBrowser = () => (isOpen.value = true)

/** The card list as a panel from the right. Closes once a card is picked. */
export function BrowserDialog() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (isOpen.value) ref.current!.showModal()
    else ref.current!.close()
  }, [isOpen.value])
  const pick = (card: Card) => {
    showCard(card)
    isOpen.value = false
  }

  return (
    <dialog ref={ref} class="modal modal-end" onClose={() => (isOpen.value = false)}>
      <div class="modal-box flex w-[34rem] max-w-full flex-col gap-3">
        <div class="flex items-center justify-between">
          <h2 class="text-xl font-bold">Pick a card</h2>
          <form method="dialog">
            <button class="btn btn-ghost btn-sm">Close</button>
          </form>
        </div>
        <div class="min-h-0 grow">{isOpen.value && <CardBrowser onPick={pick} />}</div>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button>Close</button>
      </form>
    </dialog>
  )
}
