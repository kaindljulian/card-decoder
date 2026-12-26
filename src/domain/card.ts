/** The six properties the event compares, in the order the game lists them. */
export const PROPERTIES = ['frame', 'attribute', 'level', 'type', 'atk', 'def'] as const

export type Property = (typeof PROPERTIES)[number]

/** The eight directions a Link Monster can point to. */
export const LINK_ARROWS = ['TL', 'T', 'TR', 'L', 'R', 'BL', 'B', 'BR'] as const

export type LinkArrow = (typeof LINK_ARROWS)[number]

/** A stat printed as "?" on the card. */
export const UNKNOWN_STAT = -1

export interface Card {
  id: number
  name: string
  frame: string
  attribute: string
  /** Level, Rank or Link Rating. The event treats them as one property. */
  level: number
  type: string
  atk: number
  /** Null for Link monsters */
  def: number | null
  /** Active Link arrows for Link monsters. */
  arrows?: readonly LinkArrow[]
}

export type PropertyValue = Card[Property]
