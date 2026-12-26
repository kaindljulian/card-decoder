import type { Card, LinkArrow } from './card.ts'

/** Splits one CSV line. Only names are ever quoted, and no field spans lines. */
function splitLine(line: string): string[] {
  if (!line.includes('"')) return line.split(',')

  const fields: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"'
        i++
      } else {
        quoted = !quoted
      }
    } else if (char === ',' && !quoted) {
      fields.push(field)
      field = ''
    } else {
      field += char
    }
  }
  fields.push(field)
  return fields
}

/** Parses the monster CSV and keeps the cards that exist in Master Duel. */
export function parseCards(csv: string): Card[] {
  const [header, ...lines] = csv.trimEnd().split('\n')
  const columns = header.split(',')
  const column = (name: string) => {
    const index = columns.indexOf(name)
    if (index < 0) throw new Error(`Card CSV has no "${name}" column`)
    return index
  }
  const id = column('id')
  const name = column('name')
  const frame = column('frame')
  const attribute = column('attribute')
  const level = column('level')
  const type = column('type')
  const atk = column('atk')
  const def = column('def')
  const md = column('md')
  const arrows = columns.indexOf('arrows')

  const cards: Card[] = []
  for (const line of lines) {
    const fields = splitLine(line)
    if (fields[md] !== '1') continue
    const card: Card = {
      id: Number(fields[id]),
      name: fields[name],
      frame: fields[frame],
      attribute: fields[attribute],
      level: Number(fields[level]),
      type: fields[type],
      atk: Number(fields[atk]),
      def: fields[def] === '' ? null : Number(fields[def]),
    }
    if (arrows >= 0 && fields[arrows]) {
      card.arrows = fields[arrows].split(' ') as LinkArrow[]
    }
    cards.push(card)
  }
  return cards
}
