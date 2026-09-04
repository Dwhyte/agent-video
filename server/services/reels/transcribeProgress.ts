import type { ReelStatus, Run } from '@prisma/client'

import {
  broadcastReelRunUpdated,
  buildReelRunUpdatedPayload,
} from '../../lib/broadcast'
import { prisma } from '../../lib/prisma'

export async function createTranscribeRun(
  reelId: string,
  userId: string,
  reelStatus: ReelStatus,
  headline = 'Transcribing…',
): Promise<Run> {
  const run = await prisma.run.create({
    data: {
      reelId,
      kind: 'revision',
      status: 'queued',
      phase: 'ingest',
      headline,
    },
  })

  await broadcastReelRunUpdated(
    userId,
    reelId,
    buildReelRunUpdatedPayload({
      run,
      userId,
      reelStatus,
    }),
  )

  return run
}

export async function updateTranscribeRun(
  run: Run,
  userId: string,
  reelStatus: ReelStatus,
  input: {
    status: Run['status']
    headline: string
    finished?: boolean
  },
): Promise<Run> {
  const updated = await prisma.run.update({
    where: { id: run.id },
    data: {
      status: input.status,
      headline: input.headline,
      startedAt: run.startedAt ?? new Date(),
      finishedAt: input.finished ? new Date() : undefined,
    },
  })

  await broadcastReelRunUpdated(
    userId,
    run.reelId,
    buildReelRunUpdatedPayload({
      run: updated,
      userId,
      reelStatus,
    }),
  )

  return updated
}
