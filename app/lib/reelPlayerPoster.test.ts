import { describe, expect, it } from 'vitest'

import {
  grabVideoPosterFrame,
  pickReelPosterSource,
  posterSeekSeconds,
} from './reelPlayerPoster'

describe('posterSeekSeconds', () => {
  it('returns 1s when duration is missing', () => {
    expect(posterSeekSeconds(0)).toBe(1)
    expect(posterSeekSeconds(Number.NaN)).toBe(1)
  })

  it('stays near the start on long reels', () => {
    expect(posterSeekSeconds(333)).toBe(2)
  })

  it('uses 2% of short clips with a 0.5s floor', () => {
    expect(posterSeekSeconds(40)).toBe(0.8)
    expect(posterSeekSeconds(10)).toBe(0.5)
  })

  it('does not seek past the end of a tiny clip', () => {
    expect(posterSeekSeconds(0.3)).toBe(0.25)
  })
})

describe('pickReelPosterSource', () => {
  it('prefers the first picture clip over a still or baked file', () => {
    expect(
      pickReelPosterSource({
        pictureSrc: 'https://cdn.example/take.mp4',
        stillUrl: 'https://cdn.example/still.jpg',
        mediaUrl: 'https://cdn.example/bake.mp4',
        mediaMimeType: 'video/mp4',
      }),
    ).toEqual({ kind: 'video', url: 'https://cdn.example/take.mp4' })
  })

  it('treats an image picture clip as a still', () => {
    expect(
      pickReelPosterSource({
        pictureSrc: 'https://cdn.example/desk.webp',
      }),
    ).toEqual({ kind: 'image', url: 'https://cdn.example/desk.webp' })
  })

  it('falls back to an uploaded still, then baked media', () => {
    expect(
      pickReelPosterSource({
        stillUrl: 'https://cdn.example/still.jpg',
        mediaUrl: 'https://cdn.example/bake.mp4',
      }),
    ).toEqual({ kind: 'image', url: 'https://cdn.example/still.jpg' })

    expect(
      pickReelPosterSource({
        mediaUrl: 'https://cdn.example/bake.mp4',
        mediaMimeType: 'video/mp4',
      }),
    ).toEqual({ kind: 'video', url: 'https://cdn.example/bake.mp4' })
  })

  it('returns null when nothing is available', () => {
    expect(pickReelPosterSource({})).toBeNull()
  })
})

describe('grabVideoPosterFrame', () => {
  it('returns null when there is no document', async () => {
    await expect(
      grabVideoPosterFrame('https://cdn.example/take.mp4'),
    ).resolves.toBeNull()
  })
})
