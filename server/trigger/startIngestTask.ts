import { logger, task, tasks } from '@trigger.dev/sdk'
import type { ReelStatus, Run } from '@prisma/client'

import {
  broadcastReelRunUpdated,
  buildReelRunUpdatedPayload,
} from '../lib/broadcast'
import { prisma } from '../lib/prisma'
import {
  allRead,
  clipsReceived,
} from '../services/reels/runEvents'
import { clipsToIngest, ingestSourceClipTask } from './ingestSourceClipTask'

async function advanceToReading(input: {
  run: Run
  userId: string
  headline?: string | null
}): Promise<Run> {
  await prisma.legacyReel.update({
    where: { id: input.run.reelId },
    data: { status: 'processing' },
  })

  const updatedRun = await prisma.run.update({
    where: { id: input.run.id },
    data: {
      status: 'running',
      phase: 'reading',
      headline: input.headline ?? 'Reading your clips…',
      startedAt: input.run.startedAt ?? new Date(),
    },
  })

  await broadcastReelRunUpdated(
    input.userId,
    input.run.reelId,
    buildReelRunUpdatedPayload({
      run: updatedRun,
      userId: input.userId,
      reelStatus: 'processing',
    }),
  )

  return updatedRun
}

async function finishIngest(reelId: string, runId: string): Promise<void> {
  await tasks.trigger(
    'generate-first-pass',
    { reelId, runId },
    { idempotencyKey: `first-pass:${reelId}:${runId}` },
  )
}

export const startIngestTask = task({
  id: 'start-ingest',
  maxDuration: 3600,
  run: async (payload: { reelId: string; runId: string }) => {
    const reel = await prisma.legacyReel.findUnique({
      where: { id: payload.reelId },
      include: {
        sourceClips: {
          orderBy: { sort: 'asc' },
        },
      },
    })

    let run = await prisma.run.findFirst({
      where: { id: payload.runId, reelId: payload.reelId },
    })

    if (!reel || !run) {
      logger.warn('Missing start-ingest context', payload)
      return { ok: false as const }
    }

    run = await advanceToReading({
      run,
      userId: reel.userId,
      headline: run.headline,
    })

    const clips = clipsToIngest(reel.sourceClips)
    const clipCount = clips.length

    if (clipCount === 0) {
      await finishIngest(reel.id, run.id)
      return { ok: true as const, clipCount: 0 }
    }

    await clipsReceived(run, reel.userId, clipCount)

    await ingestSourceClipTask.batchTriggerAndWait(
      clips.map((clip) => ({
        payload: {
          reelId: reel.id,
          runId: run!.id,
          clipId: clip.id,
          userId: reel.userId,
        },
        options: {
          idempotencyKey: `ingest:${reel.id}:${clip.id}:${run!.id}`,
        },
      })),
    )

    await allRead(run, reel.userId, clipCount)
    await finishIngest(reel.id, run.id)

    return { ok: true as const, clipCount }
  },
})
