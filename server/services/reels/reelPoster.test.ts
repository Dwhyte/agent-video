import { describe, expect, it } from 'vitest'

import { frameBytesToJpeg, posterSeekSeconds } from './reelPoster'

function makeBmp24(width: number, height: number): Buffer {
  const rowSize = Math.ceil((width * 24) / 32) * 4
  const pixelBytes = rowSize * height
  const buffer = Buffer.alloc(54 + pixelBytes)

  buffer.write('BM', 0, 'ascii')
  buffer.writeUInt32LE(buffer.length, 2)
  buffer.writeUInt32LE(54, 10)
  buffer.writeUInt32LE(40, 14)
  buffer.writeInt32LE(width, 18)
  buffer.writeInt32LE(height, 22)
  buffer.writeUInt16LE(1, 26)
  buffer.writeUInt16LE(24, 28)

  return buffer
}

describe('posterSeekSeconds', () => {
  it('returns 1s when duration is missing', () => {
    expect(posterSeekSeconds(0)).toBe(1)
    expect(posterSeekSeconds(Number.NaN)).toBe(1)
  })

  it('stays near the start on long reels', () => {
    expect(posterSeekSeconds(333)).toBe(2)
  })
})

describe('frameBytesToJpeg', () => {
  it('passes through JPEG bytes', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00])
    expect(frameBytesToJpeg(jpeg).equals(jpeg)).toBe(true)
  })

  it('converts a BMP frame to JPEG', () => {
    const jpeg = frameBytesToJpeg(makeBmp24(4, 6))
    expect(jpeg[0]).toBe(0xff)
    expect(jpeg[1]).toBe(0xd8)
    expect(jpeg.length).toBeGreaterThan(20)
  })
})
