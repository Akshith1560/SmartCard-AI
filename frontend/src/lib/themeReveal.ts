import { flushSync } from 'react-dom'

let active: ViewTransition | undefined

/** Reveal the next theme from the selected icon, keeping a single snapshot pair. */
export function revealTheme(origin: HTMLElement | undefined, apply: () => void) {
  const root = document.documentElement
  if (active) {
    active.skipTransition()
    active = undefined
    root.removeAttribute('data-theme-reveal')
  }
  if (!origin || !document.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) {
    apply()
    return
  }

  const rect = (origin.querySelector('svg') || origin).getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  root.style.setProperty('--reveal-origin', x + 'px ' + y + 'px')
  root.style.setProperty('--reveal-radius', Math.ceil(radius) + 'px')
  root.setAttribute('data-theme-reveal', '')
  const transition = document.startViewTransition(() => {
    if (active === transition) flushSync(apply)
  })
  active = transition
  const clean = () => {
    if (active !== transition) return
    active = undefined
    root.removeAttribute('data-theme-reveal')
    root.style.removeProperty('--reveal-origin')
    root.style.removeProperty('--reveal-radius')
  }
  transition.finished.then(clean, clean)
}
