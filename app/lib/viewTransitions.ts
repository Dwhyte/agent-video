export function canUseViewTransitions(): boolean {
  if (!import.meta.client) {
    return false
  }

  return (
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
