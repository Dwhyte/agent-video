import { logger, task } from '@trigger.dev/sdk'
import type { SourceClip, SourceClipIngestState } from '@prisma/client'

import {
  groqAttachmentFits,
  isGroqConfigured,
  transcribeWithGroq,
} from '../services/ai/groqWhisper'
import {
  extractWhisperAudio,
  isInaudibleVolume,
} from '../services/media/extractWhisperAudio'
import { probeSourceClip } from '../services/media/probeSourceClip'
import { cheapClipReadWhy } from '../services/reels/cheapClipReadWhy'
import { clipDisplayName } from '../services/reels/clipDisplayName'
import {
  clipRead,
  transitionClip,
} from '../services/reels/runEvents'
import { storeSourceClipPoster } from '../services/reels/sourceClipPoster'
import { buildSourceClipUpdatedPayload } from '../services/reels/sourceClipBroadcast'
import { broadcastSourceClipUpdated } from '../lib/broadcast'
import { isImageMimeType } from '../lib/mediaKind'
import { prisma } from '../lib/prisma'
import { readUploadBuffer } from '../services/uploads/mediaUploadService'

const INGEST_STATES: SourceClipIngestState[] = ['stored', 'queued', 'failed']

function isMissingAudio(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)

  return message.includes('has no sound') || message.includes('matches no streams')
}

function plainLanguageError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)

  if (
    message.includes('ffmpeg is not available')
    || message.includes('Unable to load FFMpeg')
    || message.includes('Unable to load FFProbe')
  ) {
    return 'Could not read this one.'
  }

  return 'Could not read this one.'
}

async function resolveSilent(input: {
  clip: SourceClip
  userId: string
}): Promise<boolean> {
  if (isImageMimeType(input.clip.mimeType)) {
    return true
  }

  if (input.clip.kind !== 'talking_head' || !input.clip.mimeType.startsWith('video/')) {
    return true
  }

  if (input.clip.transcript?.trim()) {
    return false
  }

  if (!isGroqConfigured()) {
    return true
  }

  try {
    const video = await readUploadBuffer(input.clip.storageKey)
    const audio = await extractWhisperAudio(video, input.clip.originalFilename)

    if (isInaudibleVolume(audio.volume)) {
      return true
    }

    if (!groqAttachmentFits(audio.buffer.byteLength)) {
      return true
    }

    const transcription = await transcribeWithGroq({
      kind: 'file',
      buffer: audio.buffer,
      filename: audio.filename,
      mimeType: audio.mimeType,
    })

    if (!transcription.text.trim()) {
      return true
    }

    const updated = await prisma.sourceClip.update({
      where: { id: input.clip.id },
      data: { transcript: transcription.text.trim() },
    })

    await broadcastSourceClipUpdated(
      input.userId,
      updated.reelId,
      await buildSourceClipUpdatedPayload(updated),
    )

    return false
  } catch (error) {
    if (isMissingAudio(error)) {
      return true
    }

    throw error
  }
}

export const ingestSourceClipTask = task({
  id: 'ingest-source-clip',
  maxDuration: 300,
  retry: {
    maxAttempts: 2,
  },
  run: async (payload: {
    reelId: string
    runId: string
    clipId: string
    userId: string
  }) => {
    const clip = await prisma.sourceClip.findFirst({
      where: { id: payload.clipId, reelId: payload.reelId },
    })

    const run = await prisma.run.findFirst({
      where: { id: payload.runId, reelId: payload.reelId },
    })

    const reel = await prisma.legacyReel.findUnique({
      where: { id: payload.reelId },
    })

    if (!clip || !run || !reel) {
      logger.warn('Missing ingest context', payload)
      return { ok: false as const }
    }

    let workingClip = await transitionClip({
      clip,
      userId: payload.userId,
      state: 'reading',
    })

    let silent = false

    try {
      const probe = await probeSourceClip(workingClip.storageKey, workingClip.mimeType)

      if (workingClip.durationSeconds === null && probe.durationSeconds !== null) {
        workingClip = await prisma.sourceClip.update({
          where: { id: workingClip.id },
          data: { durationSeconds: probe.durationSeconds },
        })

        await broadcastSourceClipUpdated(
          payload.userId,
          workingClip.reelId,
          await buildSourceClipUpdatedPayload(workingClip),
        )
      }

      await storeSourceClipPoster(workingClip, payload.userId)
      workingClip = await prisma.sourceClip.findUniqueOrThrow({
        where: { id: workingClip.id },
      })

      silent = await resolveSilent({ clip: workingClip, userId: payload.userId })
      workingClip = await prisma.sourceClip.findUniqueOrThrow({
        where: { id: workingClip.id },
      })
    } catch (error) {
      logger.error('Clip ingest failed', {
        clipId: workingClip.id,
        error,
      })

      workingClip = await transitionClip({
        clip: workingClip,
        userId: payload.userId,
        state: 'failed',
        error: plainLanguageError(error),
      })

      const displayName = clipDisplayName(workingClip.originalFilename)

      await clipRead({
        run,
        userId: payload.userId,
        clip: workingClip,
        body: displayName,
        why: await cheapClipReadWhy({
          clip: workingClip,
          reel,
          failed: true,
        }),
      })

      return { ok: true as const, clipId: workingClip.id, failed: true }
    }

    workingClip = await transitionClip({
      clip: workingClip,
      userId: payload.userId,
      state: 'read',
    })

    const displayName = clipDisplayName(workingClip.originalFilename)
    const body = silent ? displayName : `${displayName} — read`

    await clipRead({
      run,
      userId: payload.userId,
      clip: workingClip,
      body,
      why: await cheapClipReadWhy({
        clip: workingClip,
        reel,
        silent,
      }),
    })

    return { ok: true as const, clipId: workingClip.id, failed: false }
  },
})

export function clipsToIngest(
  clips: Array<{ id: string; ingestState: SourceClipIngestState }>,
): Array<{ id: string; ingestState: SourceClipIngestState }> {
  return clips.filter((clip) => INGEST_STATES.includes(clip.ingestState))
}
