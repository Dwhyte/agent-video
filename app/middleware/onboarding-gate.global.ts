import { fetchCurrentUser } from '~/features/auth/queries'
import { isAuthenticatedSession } from '~/lib/auth-session'
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server || to.path === '/login' || to.path.startsWith('/auth/') || to.path.startsWith('/oauth/')) return
  if (!(await isAuthenticatedSession())) return
  const user = await fetchCurrentUser()
  if (user && !user.onboardingCompleted && !to.path.startsWith('/onboarding')) return navigateTo('/onboarding')
})
