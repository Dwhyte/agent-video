export const SHADOW_FRAME_WIDTH = 540
export const SHADOW_FRAME_HEIGHT = 960
export const SHADOW_MAX_BYTES = 80 * 1024 * 1024
export const SHADOW_BUDGET_BYTES = 70 * 1024 * 1024
export const SHADOW_AUDIO_BITRATE_BPS = 128_000
export const SHADOW_MIN_VIDEO_BITRATE_BPS = 200_000

export type ShadowProbeInfo = {
  durationSeconds: number
  width: number
  height: number
  colorTransfer: string | null
  hasDolbyVisionSideData: boolean
}

function sideDataIndicatesDolbyVision(
  sideDataList: unknown,
): boolean {
  if (!Array.isArray(sideDataList)) {
    return false
  }

  return sideDataList.some((entry) => {
    if (!entry || typeof entry !== 'object') {
      return false
    }

    const type = (entry as { side_data_type?: string }).side_data_type ?? ''

    return /dovi|dolby/i.test(type)
  })
}

export function parseShadowProbeJson(stdout: string): ShadowProbeInfo | null {
  try {
    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string }
      streams?: Array<{
        codec_type?: string
        width?: number
        height?: number
        color_transfer?: string
        side_data_list?: unknown
      }>
    }

    const durationRaw = Number.parseFloat(parsed.format?.duration ?? '')
    const durationSeconds =
      Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : null

    const videoStream = parsed.streams?.find(
      (stream) => stream.codec_type === 'video',
    )

    const width =
      videoStream?.width != null && videoStream.width > 0
        ? videoStream.width
        : null
    const height =
      videoStream?.height != null && videoStream.height > 0
        ? videoStream.height
        : null

    if (
      durationSeconds == null
      || width == null
      || height == null
    ) {
      return null
    }

    return {
      durationSeconds,
      width,
      height,
      colorTransfer: videoStream?.color_transfer ?? null,
      hasDolbyVisionSideData: sideDataIndicatesDolbyVision(
        videoStream?.side_data_list,
      ),
    }
  } catch {
    return null
  }
}

export function needsHdrTonemap(
  probe: Pick<ShadowProbeInfo, 'colorTransfer' | 'hasDolbyVisionSideData'>,
): boolean {
  if (probe.hasDolbyVisionSideData) {
    return true
  }

  const transfer = probe.colorTransfer?.toLowerCase() ?? ''

  return transfer === 'arib-std-b67' || transfer === 'smpte2084'
}

const scalePadFilter = `scale=${SHADOW_FRAME_WIDTH}:${SHADOW_FRAME_HEIGHT}:force_original_aspect_ratio=decrease,pad=${SHADOW_FRAME_WIDTH}:${SHADOW_FRAME_HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=black`

const tonemapPrefix =
  'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p'

export function buildShadowVideoFilter(tonemap: boolean): string {
  if (tonemap) {
    return `${tonemapPrefix},${scalePadFilter},format=yuv420p`
  }

  return `${scalePadFilter},format=yuv420p`
}

export function computeShadowVideoBitrateBps(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return SHADOW_MIN_VIDEO_BITRATE_BPS
  }

  const totalBitBudget = SHADOW_BUDGET_BYTES * 8
  const audioBits = SHADOW_AUDIO_BITRATE_BPS * durationSeconds
  const videoBits = totalBitBudget - audioBits
  const videoBps = Math.floor(videoBits / durationSeconds)

  return Math.max(videoBps, SHADOW_MIN_VIDEO_BITRATE_BPS)
}
