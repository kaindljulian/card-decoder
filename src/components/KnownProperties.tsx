import { PROPERTY_LABELS } from '../domain/format.ts'
import { slots } from '../state/guess.ts'
import { PropertyIcon } from './PropertyIcon.tsx'
import { PropertyText } from './PropertyText.tsx'

/** What the game has revealed about the target so far. */
export function KnownProperties() {
  return (
    <section>
      <h2 class="mb-2 text-2xl">What you know</h2>
      <dl class="grid grid-cols-[auto_auto_1fr] items-center gap-x-3 gap-y-1.5 text-lg">
        {slots.value.map(({ property, known }) => (
          <div key={property} class="contents">
            <dt class="contents">
              <PropertyIcon property={property} />
              <span>{PROPERTY_LABELS[property]}</span>
            </dt>
            <dd class="text-right font-bold">
              <PropertyText property={property} value={known} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
