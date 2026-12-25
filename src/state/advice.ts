import { effect, signal } from '@preact/signals'
import { PROPERTIES } from '../domain/card.ts'
import type { Advice } from '../solver/advise.ts'
import type { WorkerRequest, WorkerResponse } from '../solver/worker.ts'
import { catalog } from './catalog.ts'
import { candidates, knowledge, needsStartingClue, solvedCard, stock } from './session.ts'

/** The solver's advice, or null while it is thinking or has nothing to say. */
export const advice = signal<Advice | null>(null)

/** Keeps `advice` up to date with the session. The solver runs in a worker. */
export function startAdvisor() {
  const worker = new Worker(new URL('../solver/worker.ts', import.meta.url), { type: 'module' })
  const send = (request: WorkerRequest) => worker.postMessage(request)
  let latest = 0

  worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
    // Only the newest request matters, the session has moved on from the others.
    if (data.id === latest) advice.value = data.advice
  }

  effect(() => {
    if (catalog.value) send({ kind: 'init', table: catalog.value.table })
  })

  effect(() => {
    const index = catalog.value
    const id = ++latest
    advice.value = null
    if (!index || needsStartingClue.value || solvedCard.value || candidates.value.length === 0) return

    const rows = new Set(candidates.value.map((card) => index.groupOf.get(card.id)!))
    const { revealed } = knowledge.value
    send({
      kind: 'advise',
      id,
      request: {
        pool: Uint16Array.from(rows),
        hidden: PROPERTIES.flatMap((property, i) => (revealed.has(property) ? [] : [i])),
        stock: stock.value,
      },
    })
  })
}
