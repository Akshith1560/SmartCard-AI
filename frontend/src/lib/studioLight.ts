/**
 * Studio light: a bright arc that travels around a glass control's border, always
 * facing the pointer, like a lamp circling a glass bead. The angle is unwrapped so the
 * light takes the short way round instead of spinning back through 360 degrees.
 */
const REST_ANGLE = 315
const state = new WeakMap<HTMLElement, number>()

export function trackStudioLight(el: HTMLElement, clientX: number, clientY: number) {
  const rect = el.getBoundingClientRect()
  const toPointer = Math.atan2(clientY - (rect.top + rect.height / 2), clientX - (rect.left + rect.width / 2)) * 180 / Math.PI + 90
  const previous = state.get(el) ?? REST_ANGLE
  let next = toPointer
  while (next - previous > 180) next -= 360
  while (next - previous < -180) next += 360
  state.set(el, next)
  el.style.setProperty('--lg-angle', `${next}deg`)
  el.style.setProperty('--lg-pointer-x', `${clientX - rect.left}px`)
  el.style.setProperty('--lg-pointer-y', `${clientY - rect.top}px`)
}

export function releaseStudioLight(el: HTMLElement) {
  const previous = state.get(el) ?? REST_ANGLE
  const turns = Math.round((previous - REST_ANGLE) / 360)
  state.set(el, REST_ANGLE + turns * 360)
  el.style.setProperty('--lg-angle', `${REST_ANGLE + turns * 360}deg`)
  el.style.removeProperty('--lg-pointer-x')
  el.style.removeProperty('--lg-pointer-y')
}
