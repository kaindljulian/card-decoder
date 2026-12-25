import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import levelStar from '../../assets/level_star.svg'
import rankStar from '../../assets/rank_star.svg'
import type { Card, Property } from '../../domain/card.ts'
import { formatFrame, formatValue } from '../../domain/format.ts'
import { AttributeIcon } from '../AttributeIcon.tsx'
import { imageUrl } from './imageUrl.ts'

/** Cards whose image is not in the bucket, so they are requested only once. */
const missing = new Set<number>()

const ATTRIBUTE_GLOW: Record<string, string> = {
  DARK: '#6d3a9c', LIGHT: '#b9a24a', EARTH: '#7b6650', WATER: '#2f7fba',
  FIRE: '#c2452b', WIND: '#3f9455', DIVINE: '#b8932e',
}

function Art({ id, attribute, large }: { id?: number; attribute?: string; large?: boolean }) {
  const [failedId, setFailedId] = useState<number>()
  const src = id === undefined ? undefined : imageUrl(id, large ? 'full' : 'cropped')
  if (!src || id === undefined || failedId === id || missing.has(id)) {
    return (
      <div class="ygo-noart" style={attribute ? { '--glow': ATTRIBUTE_GLOW[attribute] } : {}}>
        {attribute && id !== undefined ? <AttributeIcon attribute={attribute} /> : <span>?</span>}
      </div>
    )
  }
  return (
    <img
      key={id}
      src={src}
      class={large ? 'is-scan' : ''}
      alt=""
      loading={large ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => {
        missing.add(id)
        setFailedId(id)
      }}
    />
  )
}

export type RenderPart = (property: Property, content: ComponentChildren) => ComponentChildren

interface Props {
  /** Properties that are left out get an empty field. */
  card: Partial<Card>
  /** Uses the sharp card scan instead of the thumbnail. */
  large?: boolean
  /** Wraps the printed spot of each property, for example in a button. */
  part?: RenderPart
}

/** The empty field of a value that is not known. The width is in percent of the card. */
function Blank({ width }: { width: number }) {
  return <span class="ygo-blank" style={{ width: `${width}cqw` }} />
}

/** Roughly how many characters fit in the name bar before it has to squeeze. */
const NAME_LENGTH = 16.5

/** A monster card, with each property where a real card prints it. */
export function YgoCard({ card, large, part = (_, content) => content }: Props) {
  const [base, pendulum] = (card.frame ?? '').split('_')
  const { level, type, atk, def, name = '' } = card
  const isLink = base === 'link'
  const isRank = base === 'xyz'

  return (
    <div class="ygo" data-frame={base} data-pendulum={pendulum ? '' : undefined}>
      <div class="ygo-body" />
      <div class="ygo-name">
        <span>
          <span style={{ '--squeeze': Math.min(1, NAME_LENGTH / name.length) }}>{name}</span>
        </span>
        {card.attribute ? (
          part('attribute', <AttributeIcon attribute={card.attribute} class="ygo-attribute" />)
        ) : (
          <span class="ygo-attribute ygo-blank" />
        )}
      </div>
      {level === undefined && !isLink && (
        <div class={`ygo-level ygo-blank ${isRank ? 'is-rank' : ''}`} style={{ width: '25.2cqw' }} />
      )}
      {level !== undefined && !isLink && (
        <div
          class={`ygo-level ${isRank ? 'is-rank' : ''}`}
          style={{
            width: `${level * 6.3}cqw`,
            backgroundImage: `url("${isRank ? rankStar : levelStar}")`,
          }}
        >
          {part('level', null)}
        </div>
      )}
      <div class="ygo-art">
        <Art id={card.id} attribute={card.attribute} large={large} />
      </div>
      {pendulum && <div class="ygo-scale" />}
      <div class="ygo-box">
        <div class="ygo-type">
          [{type ? part('type', type) : <Blank width={24} />}/
          {base ? part('frame', formatFrame(card.frame!)) : <Blank width={20} />}]
        </div>
        <div class="ygo-text" />
        <div class="ygo-stats">
          {part('atk', <span>ATK/{atk === undefined ? <Blank width={13} /> : formatValue('atk', atk)}</span>)}
          {isLink
            ? part('level', <span>LINK-{level ?? <Blank width={5} />}</span>)
            : part('def', <span>DEF/{def === undefined ? <Blank width={13} /> : formatValue('def', def)}</span>)}
        </div>
      </div>
    </div>
  )
}
