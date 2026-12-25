import type { Property, PropertyValue } from '../domain/card.ts'
import { formatValue } from '../domain/format.ts'
import { AttributeIcon } from './AttributeIcon.tsx'

interface Props {
  property: Property
  value: PropertyValue | undefined
}

/** A property's value, with the icon or frame color that the card uses for it. */
export function PropertyText({ property, value }: Props) {
  if (value === undefined) return <span class="opacity-40">?</span>
  if (property === 'attribute') {
    return (
      <span class="inline-flex items-center gap-1.5">
        <AttributeIcon attribute={String(value)} class="size-5 shrink-0" />
        <span>{value}</span>
      </span>
    )
  }
  if (property === 'frame') {
    const [base, pendulum] = String(value).split('_')
    return (
      <span class="inline-flex min-w-0 items-center gap-1.5">
        <span class="frame-swatch" data-frame={base} data-pendulum={pendulum ? '' : undefined} />
        <span class="truncate">{formatValue(property, value)}</span>
      </span>
    )
  }
  return <span>{formatValue(property, value)}</span>
}
