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

function GitHubLink() {
  return (
    <a
      href="https://github.com/kaindljulian/card-decoder"
      class="github-link"
      aria-label="Source code on GitHub"
      title="Source code on GitHub"
    >
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
      </svg>
    </a>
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
      <GitHubLink />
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
