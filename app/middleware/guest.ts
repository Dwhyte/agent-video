import { finalizeAuthSession } from '~/features/auth/queries'
import { resolveLandingRoute, toLandingRouteUserFromAuth } from '~/features/onboarding/resolveLandingRoute'
import { fetchCurrentUser } from '~/features/auth/fetchCurrentUser'
import { isAuthenticatedSession } from '~/lib/auth-session'

export default defineNuxtRouteMiddleware(async () => {
  if (import.meta.server) {
    return
  }

  if (!(await isAuthenticatedSession())) {
    return
  }

  let user = await fetchCurrentUser()

  if (!user) {
    user = await finalizeAuthSession()
  }

  if (!user) {
    return
  }

  return navigateTo(resolveLandingRoute(toLandingRouteUserFromAuth(user)))
})
