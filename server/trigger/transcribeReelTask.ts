import { randomBytes } from 'node:crypto'

import { AbortTaskRunError, logger, task } from '@trigger.dev/sdk'
import type { Run } from '@prisma/client'

import {
  groqAttachmentFits,
  transcribeWithGroq,
} from '../services/ai/groqWhisper'
import {
  extractWhisperAudio,
  isInaudibleVolume,
  noSoundMessage,
} from '../services/media/extractWhisperAudio'
import { applySpeechRevision } from '../services/reels/applySpeechRevision'
import { speechItemsFromGroqSegments } from '../services/reels/speechFromTranscription'
import { updateTranscribeRun } from '../services/reels/transcribeProgress'
import { prisma } from '../lib/prisma'
import { sizeBytesToNumber } from '../lib/sizeBytes'
import { readUploadBuffer } from '../services/uploads/mediaUploadService'
import type { SpeechItem } from '../services/reels/composition/types'

async function extractClipAudio(clip: {
  storageKey: string
  originalFilename: string
}) {
  const video = await readUploadBuffer(clip.storageKey)
  const audio = await extractWhisperAudio(video, clip.originalFilename)

  if (!groqAttachmentFits(audio.buffer.byteLength)) {
    throw new Error(
      `Extracted audio from ${clip.originalFilename} is still over Groq's 25MB limit.`,
    )
  }

  return audio
}

export const transcribeReelTask = task({
  id: 'transcribe-reel',
  maxDuration: 3600,
  retry: {
    maxAttempts: 2,
    minTimeoutInMs: 4000,
    maxTimeoutInMs: 20000,
    factor: 2,
  },
  run: async (payload: { reelId: string; userId: string; runId?: string }) => {
    const reel = await prisma.legacyReel.findFirst({
      where: {
        id: payload.reelId,
        userId: payload.userId,
        deletedAt: null,
      },
      include: {
        sourceClips: {
          where: { kind: 'talking_head' },
          orderBy: { sort: 'asc' },
        },
      },
    })

    if (!reel) {
      logger.warn('Reel not found for transcription', payload)
      return { ok: false as const, reason: 'reel_not_found' }
    }

    const clips = reel.sourceClips.filter(
      (clip) =>
        clip.mimeType.startsWith('video/')
        && clip.ingestState !== 'read',
    )

    if (clips.length === 0) {
      throw new Error('No talking-head video clips to transcribe.')
    }

    let run: Run | null = payload.runId
      ? await prisma.run.findUnique({ where: { id: payload.runId } })
      : null

    async function mark(headline: string, status: Run['status'] = 'running', finished = false) {
      if (!run) {
        return
      }

      run = await updateTranscribeRun(run, payload.userId, reel!.status, {
        status,
        headline,
        finished,
      })
    }

    await mark(
      clips.length === 1
        ? 'Transcribing your take…'
        : `Transcribing 1 of ${clips.length} takes…`,
    )

    const speech: SpeechItem[] = []
    const clipTranscripts: Array<{ sourceClipId: string; transcript: string }> = []
    const silentNames: string[] = []

    try {
      for (const [index, clip] of clips.entries()) {
        const clipLabel =
          clips.length === 1
            ? clip.originalFilename
            : `${index + 1} of ${clips.length} · ${clip.originalFilename}`

        await mark(`Pulling audio from ${clipLabel}…`)

        logger.info('Extracting audio for transcription', {
          reelId: reel.id,
          sourceClipId: clip.id,
          filename: clip.originalFilename,
          sizeBytes: sizeBytesToNumber(clip.sizeBytes),
        })

        const audio = await extractClipAudio(clip)

        logger.info('Measured extract volume', {
          reelId: reel.id,
          sourceClipId: clip.id,
          filename: clip.originalFilename,
          meanDb: audio.volume.meanDb,
          maxDb: audio.volume.maxDb,
        })

        if (isInaudibleVolume(audio.volume)) {
          silentNames.push(clip.originalFilename)
          logger.warn('Skipping silent clip', {
            reelId: reel.id,
            sourceClipId: clip.id,
            filename: clip.originalFilename,
            meanDb: audio.volume.meanDb,
            maxDb: audio.volume.maxDb,
          })
          await mark(`${clip.originalFilename} has no sound — skipping.`)
          continue
        }

        await mark(`Listening to ${clipLabel}…`)

        const transcription = await transcribeWithGroq({
          kind: 'file',
          buffer: audio.buffer,
          filename: audio.filename,
          mimeType: audio.mimeType,
        })

        clipTranscripts.push({
          sourceClipId: clip.id,
          transcript: transcription.text,
        })

        let clipSpeech = speechItemsFromGroqSegments(
          transcription.segments ?? [],
          clip.id,
        )

        if (clipSpeech.length === 0 && transcription.text.trim() !== '') {
          const end =
            clip.durationSeconds != null && clip.durationSeconds > 0
              ? clip.durationSeconds
              : 3

          clipSpeech = [
            {
              id: `speech-${clip.id}-${randomBytes(3).toString('hex')}`,
              sourceClipId: clip.id,
              start: 0,
              end: Math.round(end * 100) / 100,
              text: transcription.text.trim(),
              included: true,
            },
          ]
        }

        speech.push(...clipSpeech)
      }

      if (speech.length === 0 && silentNames.length > 0) {
        const message =
          silentNames.length === 1
            ? noSoundMessage(silentNames[0])
            : 'These takes have no sound. Transcribe needs the mic in the file.'

        throw new AbortTaskRunError(message)
      }

      const result = await applySpeechRevision(payload.userId, reel.id, {
        speech,
        clipTranscripts,
      })

      const ready =
        result.speechCount === 1
          ? 'Transcript ready — 1 line.'
          : `Transcript ready — ${result.speechCount} lines.`
      const skipped =
        silentNames.length === 1
          ? ' 1 take had no sound.'
          : silentNames.length > 1
            ? ` ${silentNames.length} takes had no sound.`
            : ''

      await mark(`${ready}${skipped}`, 'succeeded', true)

      logger.info('Transcription complete', {
        reelId: reel.id,
        speechCount: result.speechCount,
        versionNumber: result.versionNumber,
        silentClipCount: silentNames.length,
      })

      return {
        ok: true as const,
        speechCount: result.speechCount,
        versionId: result.versionId,
        versionNumber: result.versionNumber,
      }
    } catch (error) {
      const message =
        error instanceof Error && error.message.trim() !== ''
          ? error.message
          : 'Transcription failed.'

      await mark(message, 'failed', true)
      throw error
    }
  },
})
