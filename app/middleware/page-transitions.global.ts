import { canUseViewTransitions } from '~/lib/viewTransitions'

const overlappingPageTransition = { name: 'page' }

export default defineNuxtRouteMiddleware((to, from) => {
  if (import.meta.server) {
    return
  }

  if (canUseViewTransitions()) {
    to.meta.pageTransition = false
    from.meta.pageTransition = false
    return
  }

  to.meta.pageTransition = overlappingPageTransition
  from.meta.pageTransition = overlappingPageTransition
})
