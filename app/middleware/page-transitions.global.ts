import { resolvePageTransition } from '~/lib/pageTransitions'
import { canUseViewTransitions } from '~/lib/viewTransitions'

export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server) {
    return
  }

  // Native view transitions snapshot the whole app and flash Library chrome.
  // The PHP app skips them; staggered reel appear is the only motion.
  to.meta.viewTransition = false
  from.meta.viewTransition = false

  const pageTransition = resolvePageTransition(
    to.path,
    from.path,
    canUseViewTransitions(),
  )

  to.meta.pageTransition = pageTransition
  from.meta.pageTransition = pageTransition
})
