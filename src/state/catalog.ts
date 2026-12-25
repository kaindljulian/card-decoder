import { signal } from '@preact/signals'
import { buildCardIndex, type CardIndex } from '../domain/cardIndex.ts'
import { parseCards } from '../domain/parseCards.ts'

const CSV_URL = '/monsters.csv.gz'

export const catalog = signal<CardIndex | null>(null)
export const catalogError = signal<string | null>(null)

async function fetchCsv(): Promise<string> {
  const response = await fetch(CSV_URL)
  if (!response.ok) throw new Error(`Failed to fetch ${CSV_URL} (${response.status})`)

  // Some servers, like the Vite dev server, send .gz files with a
  // Content-Encoding header, so the browser has already decompressed them.
  const blob = await response.blob()
  const [first, second] = new Uint8Array(await blob.slice(0, 2).arrayBuffer())
  const isGzip = first === 0x1f && second === 0x8b
  if (!isGzip) return blob.text()
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text()
}

export async function loadCatalog() {
  catalogError.value = null
  try {
    const cards = parseCards(await fetchCsv())
    const { compare } = new Intl.Collator('en')
    catalog.value = buildCardIndex(cards.sort((a, b) => compare(a.name, b.name)))
  } catch (error) {
    catalogError.value = error instanceof Error ? error.message : String(error)
  }
}
