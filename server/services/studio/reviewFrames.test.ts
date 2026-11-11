import { describe, expect, it } from 'vitest'
import { afterFrameTime, clampFrameTime, frameKey } from './reviewFrames'

describe('review frames', () => {
  it('lands the after frame on the agent time, then footage usage, then the note', () => {
    expect(afterFrameTime({ timeSeconds: 18, resultTimeSeconds: 17.2 }, 20)).toBe(17.2)
    expect(afterFrameTime({ timeSeconds: 18, resultTimeSeconds: null }, 20)).toBe(20)
    expect(afterFrameTime({ timeSeconds: 18, resultTimeSeconds: null }, null)).toBe(18)
  })

  it('keeps the seek inside the clip', () => {
    expect(clampFrameTime(50, 41)).toBeCloseTo(40.9)
    expect(clampFrameTime(-1, 41)).toBe(0)
    expect(clampFrameTime(12, null)).toBe(12)
  })

  it('stores stills next to the result shadow', () => {
    expect(frameKey('projects/p/reels/r/proxy/t4.mp4', 'c1', 'after')).toBe('projects/p/reels/r/proxy/c1.after.jpg')
  })
})
