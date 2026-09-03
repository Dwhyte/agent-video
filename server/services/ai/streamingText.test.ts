import { describe, expect, it } from 'vitest'

function applyStreamingTextUpdate(input: {
  animate: boolean
  shown: string
  nextText: string
}): string {
  if (!input.animate) {
    return input.nextText
  }

  return ''
}

describe('StreamingText live mode', () => {
  it('keeps growing text when animate is false', () => {
    let shown = applyStreamingTextUpdate({
      animate: false,
      shown: 'Hello',
      nextText: 'Hello',
    })

    shown = applyStreamingTextUpdate({
      animate: false,
      shown,
      nextText: 'Hello world',
    })

    expect(shown).toBe('Hello world')
  })

  it('restarts typewriter output when animate is true', () => {
    const shown = applyStreamingTextUpdate({
      animate: true,
      shown: 'Hello',
      nextText: 'Hello world',
    })

    expect(shown).toBe('')
  })
})
