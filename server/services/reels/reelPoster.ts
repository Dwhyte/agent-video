import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, extname, join } from 'node:path'
import { promisify } from 'node:util'

import { tasks } from '@trigger.dev/sdk'
import jpeg from 'jpeg-js'

import { isImageMimeType, mimeTypeFromStorageKey, resolveMediaMimeType } from '../../lib/mediaKind'
import { prisma } from '../../lib/prisma'
import {
  generateStorageKey,
  readUploadBuffer,
  resolveMediaReadUrl,
  storeUploadBuffer,
} from '../uploads/mediaUploadService'

const execFileAsync = promisify(execFile)

export function posterSeekSeconds(duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) {
    return 1
  }

  const seek = Math.min(2, Math.max(0.5, duration * 0.02))

  return Math.min(seek, Math.max(0, duration - 0.05))
}

export async function storePosterJpeg(reelId: string, jpeg: Buffer): Promise<string> {
  const posterKey = generateStorageKey(`${reelId}.jpg`, 'posters')
  await storeUploadBuffer(posterKey, jpeg, 'image/jpeg')
  return posterKey
}

function bmpToRgba(buffer: Buffer): { width: number; height: number; data: Buffer } {
  if (buffer.toString('ascii', 0, 2) !== 'BM') {
    throw new Error('Not a BMP frame.')
  }

  const offset = buffer.readUInt32LE(10)
  const width = buffer.readInt32LE(18)
  const rawHeight = buffer.readInt32LE(22)
  const bottomUp = rawHeight > 0
  const height = Math.abs(rawHeight)
  const bitCount = buffer.readUInt16LE(28)

  if (bitCount !== 24 && bitCount !== 32) {
    throw new Error(`Unsupported BMP bit count: ${bitCount}`)
  }

  const bytesPerPixel = bitCount / 8
  const rowSize = Math.ceil((width * bitCount) / 32) * 4
  const data = Buffer.alloc(width * height * 4)

  for (let y = 0; y < height; y += 1) {
    const srcY = bottomUp ? height - 1 - y : y
    const srcRow = offset + srcY * rowSize

    for (let x = 0; x < width; x += 1) {
      const src = srcRow + x * bytesPerPixel
      const dest = (y * width + x) * 4
      data[dest] = buffer[src + 2] ?? 0
      data[dest + 1] = buffer[src + 1] ?? 0
      data[dest + 2] = buffer[src] ?? 0
      data[dest + 3] = bytesPerPixel === 4 ? (buffer[src + 3] ?? 255) : 255
    }
  }

  return { width, height, data }
}

function scaleRgba(
  input: { width: number; height: number; data: Buffer },
  maxWidth: number,
): { width: number; height: number; data: Buffer } {
  if (input.width <= maxWidth) {
    return input
  }

  const width = maxWidth
  const height = Math.max(1, Math.round((input.height * maxWidth) / input.width))
  const data = Buffer.alloc(width * height * 4)

  for (let y = 0; y < height; y += 1) {
    const srcY = Math.min(input.height - 1, Math.floor((y * input.height) / height))

    for (let x = 0; x < width; x += 1) {
      const srcX = Math.min(input.width - 1, Math.floor((x * input.width) / width))
      const src = (srcY * input.width + srcX) * 4
      const dest = (y * width + x) * 4
      data[dest] = input.data[src] ?? 0
      data[dest + 1] = input.data[src + 1] ?? 0
      data[dest + 2] = input.data[src + 2] ?? 0
      data[dest + 3] = input.data[src + 3] ?? 255
    }
  }

  return { width, height, data }
}

export function frameBytesToJpeg(bytes: Uint8Array): Buffer {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    return Buffer.from(bytes)
  }

  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    const rgba = scaleRgba(bmpToRgba(Buffer.from(bytes)), 540)
    return Buffer.from(jpeg.encode(rgba, 82).data)
  }

  throw new Error('Unsupported poster frame format.')
}

async function extractPosterWithRemotion(
  inputPath: string,
  seekSeconds: number,
): Promise<Buffer> {
  const require = createRequire(import.meta.url)
  const rendererRoot = dirname(require.resolve('@remotion/renderer/package.json'))
  const { startLongRunningCompositor } = require(
    join(rendererRoot, 'dist/compositor/compositor.js'),
  ) as {
    startLongRunningCompositor: (options: {
      maximumFrameCacheItemsInBytes: number | null
      logLevel: 'error' | 'info' | 'warn'
      indent: boolean
      binariesDirectory: string | null
      extraThreads: number
    }) => {
      executeCommand: (type: string, payload: Record<string, unknown>) => Promise<Uint8Array>
      shutDownOrKill: () => Promise<void>
    }
  }

  const compositor = startLongRunningCompositor({
    maximumFrameCacheItemsInBytes: null,
    logLevel: 'error',
    indent: false,
    binariesDirectory: null,
    extraThreads: 0,
  })

  try {
    const bytes = await compositor.executeCommand('ExtractFrame', {
      src: inputPath,
      original_src: inputPath,
      time: seekSeconds,
      transparent: false,
      tone_mapped: true,
    })
    return frameBytesToJpeg(bytes)
  } finally {
    await compositor.shutDownOrKill()
  }
}

export async function extractPosterJpegFromVideo(
  inputPath: string,
  durationSeconds?: number | null,
): Promise<Buffer> {
  const seek = posterSeekSeconds(durationSeconds ?? 0)
  const dir = await mkdtemp(join(tmpdir(), 'reel-poster-'))
  const outputPath = join(dir, 'poster.jpg')

  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-ss',
        String(seek),
        '-i',
        inputPath,
        '-frames:v',
        '1',
        '-q:v',
        '3',
        '-vf',
        'scale=540:-2',
        outputPath,
      ],
      { timeout: 30_000 },
    )

    return await readFile(outputPath)
  } catch {
    return extractPosterWithRemotion(inputPath, seek)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export async function writePosterFromVideoFile(
  reelId: string,
  videoPath: string,
  durationSeconds?: number | null,
): Promise<string> {
  const jpeg = await extractPosterJpegFromVideo(videoPath, durationSeconds)
  return storePosterJpeg(reelId, jpeg)
}

async function materializeMediaFile(mediaKey: string): Promise<{
  path: string
  cleanup: () => Promise<void>
}> {
  if (mediaKey.startsWith('http://') || mediaKey.startsWith('https://')) {
    const response = await fetch(mediaKey)

    if (!response.ok) {
      throw new Error(`Failed to download media (${response.status}).`)
    }

    const dir = await mkdtemp(join(tmpdir(), 'reel-media-'))
    const path = join(dir, `source${extname(new URL(mediaKey).pathname) || '.mp4'}`)
    await writeFile(path, Buffer.from(await response.arrayBuffer()))

    return {
      path,
      cleanup: () => rm(dir, { recursive: true, force: true }),
    }
  }

  const buffer = await readUploadBuffer(mediaKey)
  const dir = await mkdtemp(join(tmpdir(), 'reel-media-'))
  const path = join(dir, `source${extname(mediaKey.split('?')[0] ?? mediaKey) || '.mp4'}`)
  await writeFile(path, buffer)

  return {
    path,
    cleanup: () => rm(dir, { recursive: true, force: true }),
  }
}

export async function ensureVersionPoster(
  versionId: string,
  options?: { videoPath?: string; force?: boolean },
): Promise<{ posterKey: string; posterUrl: string } | null> {
  const version = await prisma.version.findUnique({
    where: { id: versionId },
    include: {
      reel: {
        include: {
          sourceClips: {
            orderBy: { sort: 'asc' },
            select: {
              storageKey: true,
              mimeType: true,
              durationSeconds: true,
            },
          },
        },
      },
    },
  })

  if (!version) {
    return null
  }

  if (version.posterKey && !options?.force) {
    return {
      posterKey: version.posterKey,
      posterUrl: await resolveMediaReadUrl(version.posterKey),
    }
  }

  const mimeType = resolveMediaMimeType(version.mediaKey, version.reel.sourceClips)

  if (isImageMimeType(mimeType) || isImageMimeType(mimeTypeFromStorageKey(version.mediaKey))) {
    const updated = await prisma.version.update({
      where: { id: version.id },
      data: { posterKey: version.mediaKey },
    })

    return {
      posterKey: updated.posterKey!,
      posterUrl: await resolveMediaReadUrl(updated.posterKey!),
    }
  }

  const durationSeconds = version.reel.sourceClips.reduce(
    (sum, clip) => sum + (clip.durationSeconds ?? 0),
    0,
  )

  let posterKey: string

  if (options?.videoPath) {
    posterKey = await writePosterFromVideoFile(
      version.reelId,
      options.videoPath,
      durationSeconds,
    )
  } else {
    const media = await materializeMediaFile(version.mediaKey)

    try {
      posterKey = await writePosterFromVideoFile(
        version.reelId,
        media.path,
        durationSeconds,
      )
    } finally {
      await media.cleanup()
    }
  }

  await prisma.version.update({
    where: { id: version.id },
    data: { posterKey },
  })

  return {
    posterKey,
    posterUrl: await resolveMediaReadUrl(posterKey),
  }
}

export async function queueVersionPoster(versionId: string): Promise<void> {
  try {
    await tasks.trigger(
      'ensure-version-poster',
      { versionId },
      { idempotencyKey: `poster:${versionId}` },
    )
  } catch {
    // Best-effort — library cards stay empty until a later ensure succeeds.
  }
}

export function queueMissingVersionPosters(
  versions: Array<{ id: string; posterKey: string | null; mediaKey: string }>,
  sourceClips: Array<{ storageKey: string; mimeType: string }>,
): void {
  for (const version of versions) {
    if (version.posterKey) {
      continue
    }

    const mimeType = resolveMediaMimeType(version.mediaKey, sourceClips)

    if (isImageMimeType(mimeType)) {
      continue
    }

    void queueVersionPoster(version.id).catch(() => undefined)
  }
}
