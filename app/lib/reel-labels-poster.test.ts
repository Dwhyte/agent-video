import { describe, expect, it } from 'vitest'

import { reelPosterSrc } from './reel-labels'

describe('reelPosterSrc', () => {
  it('prefers a stored poster over media', () => {
    expect(
      reelPosterSrc({
        status: 'ready',
        posterUrl: 'https://cdn.example/poster.jpg',
        mediaUrl: 'https://cdn.example/bake.mp4',
        mediaMimeType: 'video/mp4',
      }),
    ).toBe('https://cdn.example/poster.jpg')
  })

  it('does not use a video URL as the library still', () => {
    expect(
      reelPosterSrc({
        status: 'ready',
        posterUrl: null,
        mediaUrl: 'https://cdn.example/bake.mp4',
        mediaMimeType: 'video/mp4',
      }),
    ).toBeNull()
  })

  it('uses image media when no poster is stored', () => {
    expect(
      reelPosterSrc({
        status: 'ready',
        posterUrl: null,
        mediaUrl: 'https://cdn.example/still.webp',
        mediaMimeType: 'image/webp',
      }),
    ).toBe('https://cdn.example/still.webp')
  })

  it('uses a local image blob while uploading', () => {
    expect(
      reelPosterSrc(
        {
          status: 'uploading',
          posterUrl: null,
          mediaUrl: null,
          mediaMimeType: null,
        },
        'blob:https://localhost/still.jpg',
      ),
    ).toBe('blob:https://localhost/still.jpg')
  })
})
