export type LandingRouteUser = {
  name: string
  onboardingCompleted: boolean
}

export const ONBOARDING_STEP_ROUTES = ['/onboarding/name'] as const

export function needsNameOnboarding(name: string): boolean {
  const trimmed = name.trim()
  if (trimmed === '') return true
  return trimmed.toLowerCase() === 'user'
}

export function getOnboardingStepIndex(path: string): number {
  return ONBOARDING_STEP_ROUTES.findIndex(
    (step) => path === step || path.startsWith(`${step}/`),
  )
}

export function isAllowedOnboardingRoute(path: string): boolean {
  return getOnboardingStepIndex(path) !== -1
}

export function resolveLandingRoute(user: LandingRouteUser): string {
  if (needsNameOnboarding(user.name) || !user.onboardingCompleted) {
    return '/onboarding/name'
  }

  return '/queue'
}

export function toLandingRouteUserFromAuth(user: {
  name: string
  onboardingCompleted: boolean
}): LandingRouteUser {
  return {
    name: user.name,
    onboardingCompleted: user.onboardingCompleted,
  }
}

const UNSAFE_POST_AUTH_PREFIXES = ['/login', '/auth/', '/onboarding']

export function isSafePostAuthRedirect(
  path: string | null | undefined,
): path is string {
  if (!path || !path.startsWith('/')) {
    return false
  }

  return !UNSAFE_POST_AUTH_PREFIXES.some((prefix) => path.startsWith(prefix))
}

export function resolvePostAuthDestination(
  user: LandingRouteUser,
  storedRedirect?: string | null,
  queryRedirect?: string | null,
): string {
  if (!user.onboardingCompleted) {
    return resolveLandingRoute(user)
  }

  if (isSafePostAuthRedirect(storedRedirect)) {
    return storedRedirect
  }

  if (isSafePostAuthRedirect(queryRedirect)) {
    return queryRedirect
  }

  return '/queue'
}
