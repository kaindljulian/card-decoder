import { UNKNOWN_STAT, type Property, type PropertyValue } from './card.ts'

export const PROPERTY_LABELS: Record<Property, string> = {
  frame: 'Frame',
  attribute: 'Attribute',
  level: 'Lv/Rank/Link',
  type: 'Type',
  atk: 'ATK',
  def: 'DEF',
}

/** "effect_pendulum" becomes "Effect Pendulum". */
export function formatFrame(frame: string): string {
  return frame
    .split('_')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}

export function formatValue(property: Property, value: PropertyValue): string {
  if (value === null) return '–'
  if (property === 'frame') return formatFrame(String(value))
  if ((property === 'atk' || property === 'def') && value === UNKNOWN_STAT) return '?'
  return String(value)
}
