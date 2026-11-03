import { tasks } from '@trigger.dev/sdk'

import { isGroqConfigured } from '../ai/groqWhisper'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { createTranscribeRun } from './transcribeProgress'

export type StartTranscribeResult = {
  reelId: string
  runId: string
  triggered: true
}

export async function startTranscribe(
  userId: string,
  reelId: string,
): Promise<StartTranscribeResult> {
  if (!isGroqConfigured()) {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'Transcription is not configured. Set GROQ_API_KEY.',
    )
  }

  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
    include: {
      sourceClips: {
        where: { kind: 'talking_head' },
        orderBy: { sort: 'asc' },
        select: { id: true },
      },
    },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  if (reel.status === 'uploading') {
    throw new ServiceError('FAILED_PRECONDITION', 'This reel is still uploading.')
  }

  if (reel.sourceClips.length === 0) {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'This reel has no talking-head clips to transcribe.',
    )
  }

  const clipCount = reel.sourceClips.length
  const headline =
    clipCount === 1
      ? 'Transcribing your take…'
      : `Transcribing 0 of ${clipCount} takes…`

  const run = await createTranscribeRun(reel.id, userId, reel.status, headline)

  await tasks.trigger(
    'transcribe-reel',
    { reelId: reel.id, userId, runId: run.id },
    { idempotencyKey: `transcribe:${reel.id}:${run.id}` },
  )

  return {
    reelId: reel.id,
    runId: run.id,
    triggered: true,
  }
}
