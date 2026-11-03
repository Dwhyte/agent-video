import type { Prisma } from '@prisma/client'

import {
  broadcastReelVersionUpdated,
  buildReelVersionUpdatedPayload,
} from '../../lib/broadcast'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { compositionFromSourceClips, normalize, resolve } from './composition'
import type { SpeechItem } from './composition/types'

const reelLookupInclude = {
  sourceClips: {
    orderBy: { sort: 'asc' as const },
    select: {
      id: true,
      durationSeconds: true,
      sort: true,
    },
  },
  versions: {
    orderBy: { versionNumber: 'desc' as const },
    take: 1,
  },
} as const

export type ClipTranscriptUpdate = {
  sourceClipId: string
  transcript: string
}

export type ApplySpeechRevisionResult = {
  versionId: string
  versionNumber: number
  speechCount: number
}

export async function applySpeechRevision(
  userId: string,
  reelId: string,
  input: {
    speech: SpeechItem[]
    clipTranscripts?: ClipTranscriptUpdate[]
  },
): Promise<ApplySpeechRevisionResult> {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
    include: reelLookupInclude,
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  const version = reel.versions[0]

  if (!version) {
    throw new ServiceError('FAILED_PRECONDITION', 'Reel has no version yet.')
  }

  const baseComposition =
    resolve(version.composition as Parameters<typeof resolve>[0])
    ?? compositionFromSourceClips(reel.sourceClips)

  const document = normalize(baseComposition)
  document.tracks.speech = input.speech

  const created = await prisma.$transaction(async (tx) => {
    if (input.clipTranscripts && input.clipTranscripts.length > 0) {
      for (const update of input.clipTranscripts) {
        await tx.sourceClip.updateMany({
          where: {
            id: update.sourceClipId,
            reelId: reel.id,
          },
          data: {
            transcript: update.transcript,
          },
        })
      }
    }

    return tx.version.create({
      data: {
        reelId: reel.id,
        versionNumber: version.versionNumber + 1,
        source: 'revision',
        mediaKey: version.mediaKey,
        posterKey: version.posterKey,
        composition: document as unknown as Prisma.InputJsonValue,
        renderStale: true,
        vidiqRefs: {},
        createdFromPinIds: [],
      },
      select: {
        id: true,
        versionNumber: true,
      },
    })
  })

  await broadcastReelVersionUpdated(
    userId,
    reel.id,
    buildReelVersionUpdatedPayload({
      reelId: reel.id,
      versionId: created.id,
      versionNumber: created.versionNumber,
      reelStatus: reel.status,
    }),
  )

  return {
    versionId: created.id,
    versionNumber: created.versionNumber,
    speechCount: input.speech.length,
  }
}
