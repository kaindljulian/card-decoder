import { signal } from '@preact/signals'

export type Route = '/' | '/main'

const readRoute = (): Route => (location.pathname.replace(/\/+$/, '') === '/main' ? '/main' : '/')

export const route = signal(readRoute())

addEventListener('popstate', () => (route.value = readRoute()))

/** Changes the page. The big card moves over to its new place if the browser can animate it. */
export function navigate(to: Route) {
  if (to === route.value) return
  const change = () => {
    history.pushState(null, '', to)
    route.value = to
    scrollTo(0, 0)
  }
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || isCalm) return change()
  document.startViewTransition(async () => {
    change()
    await new Promise((resolve) => setTimeout(resolve))
  })
}
