import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { FILMSTRIP_FRAME_COUNT } from '../../../shared/filmstrip'

import { isR2Configured, signObjectGetUrl } from '../uploads/mediaUploadService'
import { localUploadPath, uploadObjectFromPath } from '../uploads/fileUpload'
import {
  buildShadowVideoFilter,
  computeShadowVideoBitrateBps,
  needsHdrTonemap,
  parseShadowProbeJson,
  SHADOW_AUDIO_BITRATE_BPS,
  SHADOW_MAX_BYTES,
  type ShadowProbeInfo,
} from './shadowEncodeParams'

const execFileAsync = promisify(execFile)
const require = createRequire(import.meta.url)

const ENCODE_INPUT_URL_EXPIRY_SECONDS = 14_400

export type ShadowEncodeTakeInput = {
  originalR2Key: string
  proxyR2Key: string
  posterR2Key?: string
}

export type ShadowEncodeResult = {
  durationSeconds: number
  width: number
  height: number
  outputBytes: number
  posterR2Key: string | null
  filmstripR2Key: string | null
}

const LOCAL_FFMPEG_CANDIDATES = [
  '/opt/homebrew/bin/ffmpeg',
  '/usr/local/bin/ffmpeg',
]

const LOCAL_FFPROBE_CANDIDATES = [
  '/opt/homebrew/bin/ffprobe',
  '/usr/local/bin/ffprobe',
]

function firstExistingPath(candidates: Array<string | undefined>): string | null {
  for (const candidate of candidates) {
    const trimmed = candidate?.trim()

    if (trimmed && existsSync(trimmed)) {
      return trimmed
    }
  }

  return null
}

function binaryFromRequire(
  load: NodeRequire,
  specifier: string,
): string | null {
  try {
    const loaded = load(specifier) as string | { path?: string } | null
    const candidate = typeof loaded === 'string' ? loaded : loaded?.path

    if (typeof candidate === 'string' && existsSync(candidate)) {
      return candidate
    }
  } catch {
    return null
  }

  return null
}

function packageBinary(specifier: string): string | null {
  return (
    binaryFromRequire(require, specifier)
    ?? binaryFromRequire(createRequire(join(process.cwd(), 'package.json')), specifier)
  )
}

function resolveFfprobePath(): string {
  return (
    firstExistingPath([
      process.env.FFPROBE_PATH,
      ...LOCAL_FFPROBE_CANDIDATES,
      packageBinary('ffprobe-static') ?? undefined,
    ]) ?? 'ffprobe'
  )
}

export function resolveFfmpegPath(): string {
  return (
    firstExistingPath([
      process.env.FFMPEG_PATH,
      ...LOCAL_FFMPEG_CANDIDATES,
      packageBinary('ffmpeg-static') ?? undefined,
    ]) ?? 'ffmpeg'
  )
}

export async function probeShadowSource(inputUrl: string): Promise<ShadowProbeInfo> {
  const { stdout } = await execFileAsync(
    resolveFfprobePath(),
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-show_entries',
      'format=duration',
      '-show_entries',
      'stream=width,height,codec_type,color_transfer,side_data_list',
      '-select_streams',
      'v:0',
      '-of',
      'json',
      inputUrl,
    ],
    { timeout: 120_000, maxBuffer: 4 * 1024 * 1024 },
  )

  const probe = parseShadowProbeJson(stdout)

  if (!probe) {
    throw new Error('ffprobe could not read video metadata from the original.')
  }

  return probe
}

function shadowFfmpegArgs(
  inputUrl: string,
  outputPath: string,
  probe: ShadowProbeInfo,
): string[] {
  const tonemap = needsHdrTonemap(probe)
  const videoFilter = buildShadowVideoFilter(tonemap)
  const videoBitrateBps = computeShadowVideoBitrateBps(probe.durationSeconds)

  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    inputUrl,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    '-vf',
    videoFilter,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-b:v',
    String(videoBitrateBps),
    '-maxrate',
    String(Math.floor(videoBitrateBps * 1.1)),
    '-bufsize',
    String(videoBitrateBps * 2),
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    `${Math.floor(SHADOW_AUDIO_BITRATE_BPS / 1000)}k`,
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    outputPath,
  ]
}

export async function encodeShadowToFile(
  inputUrl: string,
  outputPath: string,
  probe: ShadowProbeInfo,
): Promise<void> {
  const args = shadowFfmpegArgs(inputUrl, outputPath, probe)

  try {
    await execFileAsync(resolveFfmpegPath(), args, {
      timeout: 3_600_000,
      maxBuffer: 8 * 1024 * 1024,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    if (
      message.includes('ENOENT')
      || message.includes('ffmpeg is not available')
    ) {
      throw new Error(
        'ffmpeg is not available. trigger dev runs on this machine (brew install ffmpeg). Deployed workers get ffmpeg from the Trigger build extension.',
      )
    }

    throw new Error(
      message.length > 400 ? message.slice(0, 400) : message,
    )
  }
}

export async function runShadowEncodeForTake(
  take: ShadowEncodeTakeInput,
): Promise<ShadowEncodeResult> {
  if (!take.originalR2Key || !take.proxyR2Key) {
    throw new Error('Take is missing R2 keys for shadow encode.')
  }

  const input = isR2Configured()
    ? await signObjectGetUrl(
        take.originalR2Key,
        ENCODE_INPUT_URL_EXPIRY_SECONDS,
      )
    : localUploadPath(take.originalR2Key)

  const probe = await probeShadowSource(input)

  const workDir = await mkdtemp(join(tmpdir(), 'shadow-encode-'))
  const outputPath = join(workDir, 'shadow.mp4')

  try {
    await encodeShadowToFile(input, outputPath, probe)

    const fileStat = await stat(outputPath)

    if (fileStat.size > SHADOW_MAX_BYTES) {
      throw new Error(
        `Shadow encode exceeded ${SHADOW_MAX_BYTES} bytes (${fileStat.size}).`,
      )
    }

    await uploadObjectFromPath(
      take.proxyR2Key,
      outputPath,
      'video/mp4',
    )

    let posterR2Key: string | null = null
    if (take.posterR2Key) {
      try {
        const posterPath = join(workDir, 'poster.jpg')
        await execFileAsync(resolveFfmpegPath(), ['-y', '-ss', String(Math.min(1, Math.max(0, probe.durationSeconds / 2))), '-i', outputPath, '-frames:v', '1', '-q:v', '3', posterPath], { timeout: 60_000, maxBuffer: 2 * 1024 * 1024 })
        await uploadObjectFromPath(take.posterR2Key, posterPath, 'image/jpeg')
        posterR2Key = take.posterR2Key
      } catch {
        console.warn('[shadow] Poster generation failed', { storageKey: take.posterR2Key })
      }
    }
    let filmstripR2Key: string | null = null
    try {
      const filmstripPath = join(workDir, 'filmstrip.jpg')
      const sampleRate = FILMSTRIP_FRAME_COUNT / probe.durationSeconds
      const filter = [
        `fps=${sampleRate}:start_time=0:round=up`,
        'scale=72:128:force_original_aspect_ratio=decrease',
        'pad=72:128:(ow-iw)/2:(oh-ih)/2',
        `tpad=stop_mode=clone:stop=${FILMSTRIP_FRAME_COUNT}`,
        `tile=${FILMSTRIP_FRAME_COUNT}x1`,
      ].join(',')
      await execFileAsync(resolveFfmpegPath(), [
        '-hide_banner', '-loglevel', 'error', '-y', '-i', outputPath,
        '-vf', filter, '-frames:v', '1', '-q:v', '4', filmstripPath,
      ], { timeout: 60_000, maxBuffer: 2 * 1024 * 1024 })
      const key = take.proxyR2Key.replace(/\.mp4$/, '.filmstrip.jpg')
      await uploadObjectFromPath(key, filmstripPath, 'image/jpeg')
      filmstripR2Key = key
    } catch {
      console.warn('[shadow] Filmstrip generation failed', { storageKey: take.proxyR2Key })
    }

    return {
      filmstripR2Key,
      posterR2Key,
      durationSeconds: probe.durationSeconds,
      width: probe.width,
      height: probe.height,
      outputBytes: fileStat.size,
    }
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
}
