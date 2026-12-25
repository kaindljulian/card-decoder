import type { ComponentChildren } from 'preact'
import { navigate, type Route } from '../state/route.ts'

interface Props {
  to: Route
  class?: string
  children: ComponentChildren
}

/** A link inside the app. Opening it in a new tab still works. */
export function Link({ to, class: className, children }: Props) {
  return (
    <a
      href={to}
      class={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}
