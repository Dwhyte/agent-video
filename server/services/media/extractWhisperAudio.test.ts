import { describe, expect, it } from 'vitest'

import {
  extractWhisperAudio,
  isInaudibleVolume,
  noSoundMessage,
  parseVolumeDetect,
  resolveFfmpegPath,
  volumeDetectArgs,
  whisperExtractArgs,
} from './extractWhisperAudio'

function wavHeader(dataSize: number, sampleRate = 16_000): Buffer {
  const buffer = Buffer.alloc(44)

  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)

  return buffer
}

function silentWav(durationSeconds = 0.2, sampleRate = 16_000): Buffer {
  const samples = Math.floor(durationSeconds * sampleRate)
  const dataSize = samples * 2

  return Buffer.concat([wavHeader(dataSize, sampleRate), Buffer.alloc(dataSize)])
}

function toneWav(durationSeconds = 0.3, sampleRate = 16_000, hz = 440): Buffer {
  const samples = Math.floor(durationSeconds * sampleRate)
  const dataSize = samples * 2
  const pcm = Buffer.alloc(dataSize)

  for (let index = 0; index < samples; index += 1) {
    const sample = Math.round(
      Math.sin((2 * Math.PI * hz * index) / sampleRate) * 20_000,
    )
    pcm.writeInt16LE(sample, index * 2)
  }

  return Buffer.concat([wavHeader(dataSize, sampleRate), pcm])
}

describe('whisperExtractArgs', () => {
  it('extracts 16kHz mono FLAC from the first audio track', () => {
    expect(whisperExtractArgs('/tmp/in.mov', '/tmp/out.flac')).toEqual([
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      '/tmp/in.mov',
      '-vn',
      '-map',
      '0:a:0',
      '-ar',
      '16000',
      '-ac',
      '1',
      '-c:a',
      'flac',
      '/tmp/out.flac',
    ])
  })
})

describe('volume helpers', () => {
  it('builds a volumedetect command', () => {
    expect(volumeDetectArgs('/tmp/out.flac')).toEqual([
      '-hide_banner',
      '-i',
      '/tmp/out.flac',
      '-af',
      'volumedetect',
      '-f',
      'null',
      '-',
    ])
  })

  it('parses ffmpeg volumedetect lines', () => {
    expect(
      parseVolumeDetect(
        '[Parsed_volumedetect_0 @ 0x0] mean_volume: -91.0 dB\n[Parsed_volumedetect_0 @ 0x0] max_volume: -91.0 dB\n',
      ),
    ).toEqual({ meanDb: -91, maxDb: -91 })
  })

  it('treats digital silence as inaudible', () => {
    expect(isInaudibleVolume({ meanDb: -91, maxDb: -91 })).toBe(true)
    expect(isInaudibleVolume({ meanDb: -24, maxDb: -8 })).toBe(false)
  })

  it('names the silent file in the user message', () => {
    expect(noSoundMessage('take.mov')).toBe(
      'take.mov has no sound. Transcribe needs the mic in the file.',
    )
  })
})

describe('extractWhisperAudio', () => {
  it('resolves a usable ffmpeg path', () => {
    expect(resolveFfmpegPath().length).toBeGreaterThan(0)
  })

  it('converts a wav into a small FLAC and measures silence', async () => {
    const result = await extractWhisperAudio(silentWav(), 'silence.wav')

    expect(result.filename).toBe('whisper.flac')
    expect(result.mimeType).toBe('audio/flac')
    expect(result.buffer.subarray(0, 4).toString('ascii')).toBe('fLaC')
    expect(result.buffer.byteLength).toBeGreaterThan(0)
    expect(result.buffer.byteLength).toBeLessThan(50_000)
    expect(isInaudibleVolume(result.volume)).toBe(true)
  })

  it('measures a tone as audible', async () => {
    const result = await extractWhisperAudio(toneWav(), 'tone.wav')

    expect(isInaudibleVolume(result.volume)).toBe(false)
    expect(result.volume.maxDb).toBeGreaterThan(-20)
  })

  it('fails clearly when the file has no audio', async () => {
    await expect(
      extractWhisperAudio(Buffer.from('not a media file'), 'take.mov'),
    ).rejects.toThrow(/ffmpeg could not extract audio|no audio track/)
  })
})
