import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ffmpegStatic from 'ffmpeg-static'

export const WHISPER_AUDIO_MIME = 'audio/flac'

/** Peak never louder than this → treat as no usable mic. */
export const SILENCE_MAX_DB = -40
/** Mean this low is digital/near silence even if a click peaked. */
export const SILENCE_MEAN_DB = -70

export type AudioVolume = {
  meanDb: number
  maxDb: number
}

export type WhisperAudioExtract = {
  buffer: Buffer
  filename: string
  mimeType: string
  volume: AudioVolume
}

export function whisperExtractArgs(inputPath: string, outputPath: string): string[] {
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    inputPath,
    '-vn',
    '-map',
    '0:a:0',
    '-ar',
    '16000',
    '-ac',
    '1',
    '-c:a',
    'flac',
    outputPath,
  ]
}

export function volumeDetectArgs(inputPath: string): string[] {
  return [
    '-hide_banner',
    '-i',
    inputPath,
    '-af',
    'volumedetect',
    '-f',
    'null',
    '-',
  ]
}

export function resolveFfmpegPath(): string {
  const fromEnv = process.env.FFMPEG_BIN?.trim()

  if (fromEnv) {
    return fromEnv
  }

  if (typeof ffmpegStatic === 'string' && ffmpegStatic !== '') {
    return ffmpegStatic
  }

  return 'ffmpeg'
}

function parseDbToken(token: string): number {
  if (token.toLowerCase().includes('inf')) {
    return Number.NEGATIVE_INFINITY
  }

  return Number.parseFloat(token)
}

export function parseVolumeDetect(stderr: string): AudioVolume {
  const mean = stderr.match(/mean_volume:\s+(-inf|-?\d+(?:\.\d+)?)\s+dB/i)
  const max = stderr.match(/max_volume:\s+(-inf|-?\d+(?:\.\d+)?)\s+dB/i)

  if (!mean?.[1] || !max?.[1]) {
    throw new Error('ffmpeg did not report audio levels.')
  }

  const meanDb = parseDbToken(mean[1])
  const maxDb = parseDbToken(max[1])

  if (!Number.isFinite(meanDb) && meanDb !== Number.NEGATIVE_INFINITY) {
    throw new Error('ffmpeg did not report audio levels.')
  }

  if (!Number.isFinite(maxDb) && maxDb !== Number.NEGATIVE_INFINITY) {
    throw new Error('ffmpeg did not report audio levels.')
  }

  return { meanDb, maxDb }
}

export function isInaudibleVolume(volume: AudioVolume): boolean {
  return volume.maxDb <= SILENCE_MAX_DB || volume.meanDb <= SILENCE_MEAN_DB
}

export function noSoundMessage(filename?: string): string {
  if (filename && filename.trim() !== '') {
    return `${filename} has no sound. Transcribe needs the mic in the file.`
  }

  return 'This take has no sound. Transcribe needs the mic in the file.'
}

function runFfmpeg(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(resolveFfmpegPath(), args, {
      stdio: ['ignore', 'ignore', 'pipe'],
    })

    let stderr = ''

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })

    child.on('error', (error) => {
      if ('code' in error && error.code === 'ENOENT') {
        reject(
          new Error(
            'ffmpeg is not available. Install ffmpeg or add ffmpeg-static.',
          ),
        )
        return
      }

      reject(error)
    })

    child.on('close', (code) => {
      if (code === 0) {
        resolve(stderr)
        return
      }

      const detail = stderr.trim()

      if (detail.includes('matches no streams')) {
        reject(new Error('This clip has no audio track to transcribe.'))
        return
      }

      reject(
        new Error(
          detail !== ''
            ? `ffmpeg could not extract audio: ${detail.slice(0, 400)}`
            : `ffmpeg exited with code ${code}.`,
        ),
      )
    })
  })
}

export async function extractWhisperAudio(
  input: Buffer,
  filename: string,
): Promise<WhisperAudioExtract> {
  const workDir = await mkdtemp(join(tmpdir(), 'hypeness-whisper-'))
  const extension = filename.includes('.')
    ? filename.slice(filename.lastIndexOf('.'))
    : '.mp4'
  const inputPath = join(workDir, `input${extension}`)
  const outputName = 'whisper.flac'
  const outputPath = join(workDir, outputName)

  try {
    await writeFile(inputPath, input)
    await runFfmpeg(whisperExtractArgs(inputPath, outputPath))
    const detectLog = await runFfmpeg(volumeDetectArgs(outputPath))
    const buffer = await readFile(outputPath)

    return {
      buffer,
      filename: outputName,
      mimeType: WHISPER_AUDIO_MIME,
      volume: parseVolumeDetect(detectLog),
    }
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
}
