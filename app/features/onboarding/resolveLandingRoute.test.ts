import { describe, expect, it } from 'vitest'
import { resolveLandingRoute, resolvePostAuthDestination, isAllowedOnboardingRoute } from './resolveLandingRoute'
describe('onboarding navigation', () => {
  it('takes incomplete profiles through onboarding before returning to app pages', () => {
    const user = { onboardingCompleted: false, name: 'Google Name' }
    expect(resolveLandingRoute(user)).toBe('/onboarding')
    expect(resolvePostAuthDestination(user, '/takes/one')).toBe('/onboarding')
  })
  it('allows completed users to return to safe app destinations', () => {
    const user = { onboardingCompleted: true, name: 'Chosen Name' }
    expect(resolveLandingRoute(user)).toBe('/')
    expect(resolvePostAuthDestination(user, '/takes/one')).toBe('/takes/one')
    expect(resolvePostAuthDestination(user, '//evil.example')).toBe('/')
  })
  it('recognizes name, agent selection and setup routes', () => {
    expect(isAllowedOnboardingRoute('/onboarding')).toBe(true)
    expect(isAllowedOnboardingRoute('/onboarding/agents')).toBe(true)
    expect(isAllowedOnboardingRoute('/onboarding/claude')).toBe(true)
    expect(isAllowedOnboardingRoute('/connections')).toBe(false)
  })
})
