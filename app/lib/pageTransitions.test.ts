import { describe, expect, it } from 'vitest'

import {
  isInstantTransitionPath,
  isPublicChromePath,
  resolvePageTransition,
} from './pageTransitions'

describe('pageTransitions', () => {
  it('keeps the fade for login and onboarding', () => {
    expect(isPublicChromePath('/login')).toBe(true)
    expect(isPublicChromePath('/onboarding/name')).toBe(true)
    expect(isInstantTransitionPath('/login')).toBe(false)

    expect(
      resolvePageTransition(
        { path: '/onboarding/name', meta: { layout: 'onboarding' } },
        { path: '/login', meta: { layout: 'auth' } },
      ),
    ).toEqual({ name: 'page' })
  })

  it('disables the fade between authenticated app pages', () => {
    expect(isPublicChromePath('/')).toBe(false)
    expect(isPublicChromePath('/settings')).toBe(false)
    expect(isInstantTransitionPath('/reels/abc')).toBe(true)

    expect(
      resolvePageTransition(
        { path: '/reels/abc', meta: { layout: 'editor' } },
        { path: '/', meta: { layout: 'app' } },
      ),
    ).toBe(false)

    expect(
      resolvePageTransition(
        { path: '/settings', meta: { layout: 'app' } },
        { path: '/assets', meta: { layout: 'app' } },
      ),
    ).toBe(false)
  })

  it('keeps the fade when crossing into or out of public chrome', () => {
    expect(
      resolvePageTransition(
        { path: '/', meta: { layout: 'app' } },
        { path: '/login', meta: { layout: 'auth' } },
      ),
    ).toEqual({ name: 'page' })
  })
})
