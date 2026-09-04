import { describe, expect, it } from 'vitest'

function applyStreamingTextUpdate(input: {
  animate: boolean
  shown: string
  nextText: string
}): string {
  if (!input.animate) {
    return input.nextText
  }

  if (input.shown !== '' && !input.nextText.startsWith(input.shown)) {
    return ''
  }

  return input.shown
}

describe('StreamingText live mode', () => {
  it('keeps the current prefix when animate is false', () => {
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

  it('keeps the current prefix so the typewriter can catch up', () => {
    const shown = applyStreamingTextUpdate({
      animate: true,
      shown: 'Hello',
      nextText: 'Hello world',
    })

    expect(shown).toBe('Hello')
  })

  it('restarts when the next text is not a continuation', () => {
    const shown = applyStreamingTextUpdate({
      animate: true,
      shown: 'Hello',
      nextText: 'Goodbye',
    })

    expect(shown).toBe('')
  })
})
