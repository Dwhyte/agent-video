import { describe, expect, it } from 'vitest'

import {
  buildShadowVideoFilter,
  computeShadowVideoBitrateBps,
  needsHdrTonemap,
  parseShadowProbeJson,
  SHADOW_BUDGET_BYTES,
  SHADOW_FRAME_HEIGHT,
  SHADOW_FRAME_WIDTH,
  SHADOW_MIN_VIDEO_BITRATE_BPS,
} from './shadowEncodeParams'

describe('parseShadowProbeJson', () => {
  it('reads duration, dimensions, color transfer, and Dolby side data', () => {
    const stdout = JSON.stringify({
      format: { duration: '12.5' },
      streams: [
        {
          codec_type: 'video',
          width: 1080,
          height: 1920,
          color_transfer: 'smpte2084',
          side_data_list: [{ side_data_type: 'DOVI configuration record' }],
        },
      ],
    })

    expect(parseShadowProbeJson(stdout)).toEqual({
      durationSeconds: 12.5,
      width: 1080,
      height: 1920,
      colorTransfer: 'smpte2084',
      hasDolbyVisionSideData: true,
    })
  })
})

describe('needsHdrTonemap', () => {
  it('tonemaps HLG, PQ, and Dolby Vision side data', () => {
    expect(
      needsHdrTonemap({ colorTransfer: 'arib-std-b67', hasDolbyVisionSideData: false }),
    ).toBe(true)
    expect(
      needsHdrTonemap({ colorTransfer: 'smpte2084', hasDolbyVisionSideData: false }),
    ).toBe(true)
    expect(
      needsHdrTonemap({ colorTransfer: 'bt709', hasDolbyVisionSideData: true }),
    ).toBe(true)
    expect(
      needsHdrTonemap({ colorTransfer: 'bt709', hasDolbyVisionSideData: false }),
    ).toBe(false)
  })
})

describe('buildShadowVideoFilter', () => {
  it('fits 540x960 with pad and yuv420p', () => {
    const filter = buildShadowVideoFilter(false)

    expect(filter).toContain(
      `scale=${SHADOW_FRAME_WIDTH}:${SHADOW_FRAME_HEIGHT}:force_original_aspect_ratio=decrease`,
    )
    expect(filter).toContain(`pad=${SHADOW_FRAME_WIDTH}:${SHADOW_FRAME_HEIGHT}`)
    expect(filter).toContain('format=yuv420p')
    expect(filter).not.toContain('tonemap')
  })

  it('prepends tonemap for HDR sources', () => {
    const filter = buildShadowVideoFilter(true)

    expect(filter).toContain('tonemap=tonemap=hable')
    expect(filter).toContain('zscale')
  })
})

describe('computeShadowVideoBitrateBps', () => {
  it('targets the shadow byte budget minus audio', () => {
    const durationSeconds = 60
    const expected = Math.floor(
      (SHADOW_BUDGET_BYTES * 8 - 128_000 * durationSeconds) / durationSeconds,
    )

    expect(computeShadowVideoBitrateBps(durationSeconds)).toBe(expected)
  })

  it('never goes below the minimum video bitrate', () => {
    expect(computeShadowVideoBitrateBps(0)).toBe(SHADOW_MIN_VIDEO_BITRATE_BPS)
    expect(computeShadowVideoBitrateBps(-1)).toBe(SHADOW_MIN_VIDEO_BITRATE_BPS)
  })
})
