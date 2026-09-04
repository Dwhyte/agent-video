import { describe, expect, it } from 'vitest'

import { speechItemsFromGroqSegments } from './speechFromTranscription'

describe('speechItemsFromGroqSegments', () => {
  it('maps Groq segments to clip-relative speech items', () => {
    const items = speechItemsFromGroqSegments(
      [
        { id: 0, start: 0.12, end: 2.456, text: ' Hello there. ' },
        { id: 1, start: 2.5, end: 5.01, text: 'Second line.' },
        { id: 2, start: 5.5, end: 6, text: '   ' },
      ],
      'clip-abc',
    )

    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({
      sourceClipId: 'clip-abc',
      start: 0.12,
      end: 2.46,
      text: 'Hello there.',
      included: true,
    })
    expect(items[1]).toMatchObject({
      sourceClipId: 'clip-abc',
      start: 2.5,
      end: 5.01,
      text: 'Second line.',
      included: true,
    })
    expect(items[0]?.id).toMatch(/^speech-clip-abc-/)
  })
})
