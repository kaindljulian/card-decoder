import { useRef, useState } from 'preact/hooks'
import type { Card } from '../../domain/card.ts'
import { catalog } from '../../state/catalog.ts'
import { observations, session } from '../../state/session.ts'
import { Link } from '../Link.tsx'
import { frameColor } from '../ygo/frameColor.ts'
import { SpinningCard } from '../ygo/SpinningCard.tsx'
import { Vortex } from './Vortex.tsx'
import './landing.css'

const NO_CARDS: readonly Card[] = []

function OpenLink() {
  const { challenge } = session.value
  const hasStarted = challenge > 1 || observations.value.length > 0
  return (
    <Link to="/main" class="open-link">
      {hasStarted ? `Continue challenge ${challenge}` : 'Open the decoder'}
    </Link>
  )
}

/** A spinning card in a vortex of its frame color, and the way into the decoder. */
export function LandingPage() {
  const [frame, setFrame] = useState('effect')
  const eye = useRef<HTMLDivElement>(null)
  const energy = useRef(0)
  const color = frameColor(frame.split('_')[0])
  return (
    <main class="landing" style={{ '--tint': color }}>
      <Vortex color={color} eye={eye} energy={energy} />
      <div class="hero-shade" />
      <p class="hero-name">Card Decoder Companion</p>
      <div class="hero-copy">
        <h1>Which card is it?</h1>
        <OpenLink />
      </div>
      <div ref={eye} class="hero-eye">
        <SpinningCard cards={catalog.value?.cards ?? NO_CARDS} onChange={(card) => setFrame(card.frame)} energy={energy} />
      </div>
    </main>
  )
}
