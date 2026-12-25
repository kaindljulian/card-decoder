import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'

interface Props<T> {
  items: readonly T[]
  minColumnWidth: number
  /** Height of a row for a given column width. */
  rowHeight: (columnWidth: number) => number
  /** Must return an element with a key. */
  children: (item: T) => ComponentChildren
}

const OVERSCAN_ROWS = 2

/** A scrolling grid that only renders the rows in view. */
export function VirtualGrid<T>({ items, minColumnWidth, rowHeight, children }: Props<T>) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [scrollTop, setScrollTop] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current!
    const observer = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight }),
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // A new list starts at the top.
  useLayoutEffect(() => {
    ref.current!.scrollTop = 0
    setScrollTop(0)
  }, [items])

  const columns = Math.max(1, Math.floor(size.width / minColumnWidth))
  const height = rowHeight(size.width / columns)
  const rows = Math.ceil(items.length / columns)
  const firstRow = Math.max(0, Math.floor(scrollTop / height) - OVERSCAN_ROWS)
  const lastRow = Math.min(rows, Math.ceil((scrollTop + size.height) / height) + OVERSCAN_ROWS)

  return (
    <div
      ref={ref}
      class="min-h-0 grow overflow-y-auto [scrollbar-gutter:stable]"
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    >
      <div style={{ height: `${rows * height}px` }}>
        {size.width > 0 && (
          <div
            class="grid"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gridAutoRows: `${height}px`,
              transform: `translateY(${firstRow * height}px)`,
            }}
          >
            {items.slice(firstRow * columns, lastRow * columns).map(children)}
          </div>
        )}
      </div>
    </div>
  )
}
