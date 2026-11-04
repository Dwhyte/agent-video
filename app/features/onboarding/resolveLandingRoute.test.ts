import { describe, expect, it } from 'vitest'
import { resolveLandingRoute, resolvePostAuthDestination, isAllowedOnboardingRoute } from './resolveLandingRoute'
describe('onboarding navigation', () => {
  it('takes incomplete profiles through onboarding before returning to app pages', () => {
    const user = { onboardingCompleted: false, name: 'Google Name', workspaceSlug: null }
    expect(resolveLandingRoute(user)).toBe('/onboarding')
    expect(resolvePostAuthDestination(user, '/takes/one')).toBe('/onboarding')
  })
  it('allows completed users to return to safe app destinations', () => {
    const user = { onboardingCompleted: true, name: 'Chosen Name', workspaceSlug: 'chosen-abc123' }
    expect(resolveLandingRoute(user)).toBe('/chosen-abc123/home')
    expect(resolvePostAuthDestination(user, '/takes/one')).toBe('/takes/one')
    expect(resolvePostAuthDestination(user, '//evil.example')).toBe('/chosen-abc123/home')
  })
  it('recognizes name, agent selection and setup routes', () => {
    expect(isAllowedOnboardingRoute('/onboarding')).toBe(true)
    expect(isAllowedOnboardingRoute('/onboarding/agents')).toBe(true)
    expect(isAllowedOnboardingRoute('/onboarding/claude')).toBe(true)
    expect(isAllowedOnboardingRoute('/connections')).toBe(false)
  })
})
