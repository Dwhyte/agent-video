import { execFile } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { isImageMimeType } from '../../lib/mediaKind'
import { readUploadBuffer } from '../uploads/mediaUploadService'

const execFileAsync = promisify(execFile)

export type SourceClipProbe = {
  durationSeconds: number | null
  width: number | null
  height: number | null
}

function parseProbeJson(stdout: string): SourceClipProbe {
  try {
    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string }
      streams?: Array<{ codec_type?: string; width?: number; height?: number }>
    }

    const durationRaw = Number.parseFloat(parsed.format?.duration ?? '')
    const durationSeconds =
      Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : null

    const videoStream = parsed.streams?.find((stream) => stream.codec_type === 'video')
    const width =
      videoStream?.width != null && videoStream.width > 0 ? videoStream.width : null
    const height =
      videoStream?.height != null && videoStream.height > 0 ? videoStream.height : null

    return { durationSeconds, width, height }
  } catch {
    return { durationSeconds: null, width: null, height: null }
  }
}

export async function probeSourceClipFromPath(path: string): Promise<SourceClipProbe> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-show_entries',
      'format=duration:stream=width,height,codec_type',
      '-select_streams',
      'v:0',
      '-of',
      'json',
      path,
    ],
    { timeout: 30_000 },
  )

  return parseProbeJson(stdout)
}

export async function probeSourceClip(
  storageKey: string,
  mimeType: string,
): Promise<SourceClipProbe> {
  if (isImageMimeType(mimeType) || !mimeType.startsWith('video/')) {
    return { durationSeconds: null, width: null, height: null }
  }

  const buffer = await readUploadBuffer(storageKey)
  const dir = await mkdtemp(join(tmpdir(), 'probe-clip-'))
  const path = join(dir, 'source.bin')

  try {
    await writeFile(path, buffer)
    return await probeSourceClipFromPath(path)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    if (
      message.includes('ffmpeg is not available')
      || message.includes('Unable to load FFMpeg')
      || message.includes('Unable to load FFProbe')
      || message.includes('ENOENT')
    ) {
      throw new Error('ffmpeg is not available.')
    }

    throw error
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
