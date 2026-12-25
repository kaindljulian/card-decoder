import type { RefObject } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Card } from '../../domain/card.ts'
import { loadImage } from './imageUrl.ts'
import { Spin } from './spin.ts'
import { YgoCard } from './YgoCard.tsx'
import './ygo.css'

/** Degrees per second at which the lift and lean are at their full size. */
const FULL_SPEED = 530

/** How many cards without an image to pass over before one spins with its placeholder. */
const MAX_DRAWS = 12

/** Picks a random card and loads its image. */
async function drawCard(cards: readonly Card[]): Promise<Card> {
  let card = cards[0]
  for (let i = 0; i < MAX_DRAWS; i++) {
    card = cards[Math.floor(Math.random() * cards.length)]
    const image = await loadImage(card.id, 'full')
    if (!image) continue
    await image.decode().catch(() => {})
    break
  }
  return card
}

interface Props {
  /** The cards to draw from. While there are none, the card shows its back. */
  cards: readonly Card[]
  /** Called while the card shows its back, right before `card` comes around. */
  onChange?: (card: Card) => void
  /** Kept up to date with how fast the card spins, from 0 to 1. */
  energy?: RefObject<number>
}

/** A card that spins and is another random one each time its front comes around. A click starts the next spin early. */
export function SpinningCard({ cards, onChange, energy }: Props) {
  // One front is on show. The other already holds the next card, so the swap costs nothing.
  const [fronts, setFronts] = useState<(Card | null)[]>([null, null])
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const shadow = useRef<HTMLDivElement>(null)
  const spin = useRef(new Spin())

  useEffect(() => {
    if (cards.length === 0) return
    const motion = spin.current
    // Held here, because the refs are already empty when the page is left mid-spin.
    const [stage, card, shade] = [root.current!, body.current!, shadow.current!]
    const faces = [...card.querySelectorAll<HTMLElement>('.is-front')]
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    let isStale = false
    let shown = 1
    let next: Card | null = null

    const prepareNext = async () => {
      const drawn = await drawCard(cards)
      if (isStale) return
      const hidden = 1 - shown
      setFronts((list) => list.map((old, i) => (i === hidden ? drawn : old)))
      next = drawn
    }
    /** Without a next card, for example on a slow connection, the same one comes around again. */
    const showNext = () => {
      if (!next) return
      shown = 1 - shown
      faces.forEach((face, i) => (face.style.opacity = i === shown ? '1' : '0'))
      onChange?.(next)
      next = null
      if (!isStill) void prepareNext()
    }

    let frame = 0
    let last = 0
    let time = 0
    let { turn } = motion

    const step = (now: number) => {
      // After a pause, for example in a hidden tab, the spin goes on where it was.
      const seconds = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      time += seconds
      motion.advance(seconds)

      if (motion.turn !== turn) {
        turn = motion.turn
        showNext()
      }

      const power = Math.min(1, motion.speed / FULL_SPEED)
      if (energy) energy.current = power
      const facing = Math.cos((motion.angle * Math.PI) / 180)
      const lift = Math.sin(time * 1.1) * 7 - power * 26
      const tilt = Math.sin(time * 0.8) * 3.5 - power * 5
      const lean = Math.sin(time * 0.55) * 1.2 + power * 7
      card.style.transform =
        `translateY(${lift}px) scale(${1 + power * 0.05}) rotateZ(${lean}deg) rotateX(${tilt}deg) rotateY(${motion.angle % 360}deg)`
      // The light stays in place, so it crosses the card as the card turns.
      const angle = ((motion.angle + 180) % 360) - 180
      stage.style.setProperty('--shine', `${angle * 3.2}%`)
      shade.style.transform = `translateY(${-lift * 0.6}px) scaleX(${0.2 + 0.8 * Math.abs(facing)})`
      frame = requestAnimationFrame(step)
    }

    // Off screen, there is nothing to spin.
    const visibility = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(step)
    })

    void prepareNext().then(() => {
      if (isStale) return
      showNext()
      if (isStill) {
        card.style.transform = 'rotateY(-14deg)'
        return
      }
      // The first card comes in by turning over from its back.
      motion.enter()
      visibility.observe(stage)
    })
    return () => {
      isStale = true
      cancelAnimationFrame(frame)
      visibility.disconnect()
    }
  }, [cards])

  return (
    <div ref={root} class="card3d is-spinning" aria-hidden="true" onClick={() => spin.current.start()}>
      <div ref={shadow} class="spin-shadow" />
      <div ref={body} class="card3d-body">
        {fronts.map((card, i) => (
          <div key={i} class="card3d-face is-front">
            {card && <YgoCard card={card} large />}
            <div class="spin-shine" />
          </div>
        ))}
        <div class="card3d-face is-back card-back" />
        {[-1.8, -0.9, 0, 0.9, 1.8].map((z) => (
          <div key={z} class="card3d-layer" style={{ transform: `translateZ(${z}px)` }} />
        ))}
        <div class="card3d-edge is-left" />
        <div class="card3d-edge is-right" />
      </div>
    </div>
  )
}
