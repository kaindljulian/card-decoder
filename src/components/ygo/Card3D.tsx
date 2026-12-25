import type { ComponentChildren } from 'preact'
import { useRef } from 'preact/hooks'
import './ygo.css'

const MAX_TILT = 8

interface Props {
  children: ComponentChildren
  back: ComponentChildren
  flipped?: boolean
  class?: string
}

/** A card with two sides. Turns to its back with `flipped` and tilts toward the mouse. */
export function Card3D({ children, back, flipped, class: className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  const tilt = (event: PointerEvent) => {
    const element = ref.current!
    if (event.pointerType !== 'mouse') return
    const box = element.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    element.classList.add('is-tilting')
    element.style.setProperty('--tilt-y', `${(x - 0.5) * 2 * MAX_TILT}deg`)
    element.style.setProperty('--tilt-x', `${(0.5 - y) * 2 * MAX_TILT}deg`)
    element.style.setProperty('--glare-x', `${x * 100}%`)
    element.style.setProperty('--glare-y', `${y * 100}%`)
  }
  const release = () => {
    const element = ref.current!
    element.classList.remove('is-tilting')
    element.style.setProperty('--tilt-x', '0deg')
    element.style.setProperty('--tilt-y', '0deg')
  }

  return (
    <div ref={ref} class={`card3d ${className}`} onPointerMove={tilt} onPointerLeave={release}>
      <div class="card3d-body" style={{ '--flip': flipped ? '180deg' : '0deg' }}>
        <div class="card3d-face" inert={flipped}>
          {children}
          <div class="card3d-glare" />
        </div>
        <div class="card3d-face is-back" aria-hidden="true">
          {back}
          <div class="card3d-glare" />
        </div>
      </div>
    </div>
  )
}
