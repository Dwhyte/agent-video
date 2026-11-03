import { resolvePageTransition } from '~/lib/pageTransitions'

export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server) {
    return
  }

  // Native view transitions snapshot the whole app and flash Library chrome.
  to.meta.viewTransition = false
  from.meta.viewTransition = false

  if (to.path.startsWith('/onboarding') && from.path.startsWith('/onboarding')) return

  const pageTransition = resolvePageTransition(to, from)

  to.meta.pageTransition = pageTransition
  from.meta.pageTransition = pageTransition
})
