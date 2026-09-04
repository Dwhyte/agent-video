import { describe, expect, it } from 'vitest'

import { groqAttachmentFits, isGroqFetchableUrl } from './groqWhisper'

describe('groq transcription helpers', () => {
  it('accepts https clip URLs Groq can fetch', () => {
    expect(
      isGroqFetchableUrl('https://cdn.example.com/uploads/take.mp4'),
    ).toBe(true)
  })

  it('rejects localhost and relative media paths', () => {
    expect(isGroqFetchableUrl('/api/media/uploads/take.mp4')).toBe(false)
    expect(isGroqFetchableUrl('http://localhost:3000/api/media/take.mp4')).toBe(
      false,
    )
    expect(isGroqFetchableUrl('https://localhost/uploads/take.mp4')).toBe(false)
  })

  it('caps direct uploads at 25MB', () => {
    expect(groqAttachmentFits(25 * 1024 * 1024)).toBe(true)
    expect(groqAttachmentFits(25 * 1024 * 1024 + 1)).toBe(false)
  })
})
