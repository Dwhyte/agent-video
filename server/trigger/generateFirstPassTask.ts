import { logger, task } from '@trigger.dev/sdk'
import type { ReelStatus, Run, RunPhase, RunStatus } from '@prisma/client'
import {
  broadcastReelRunUpdated,
  buildReelRunUpdatedPayload,
} from '../lib/broadcast'
import { prisma } from '../lib/prisma'
import { runFirstPassAgentHeadline } from '../services/ai/firstPassAgent'
import { resolveSignatureBook } from '../services/signature/resolveSignatureBook'
import {
  callVidIqTool,
  isVidIqConfigured,
  mapPinToTool,
} from '../services/vidiq/mapPinToTool'
import { resolveMediaMimeType } from '../lib/mediaKind'
import { resolveMediaReadUrl } from '../services/uploads/mediaUploadService'

const STUB_MEDIA_URL =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'

function pause(): Promise<void> {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    setTimeout(resolve, 400)
  })
}

async function advanceRun(input: {
  run: Run
  userId: string
  status: RunStatus
  phase: RunPhase
  headline: string
  signatureLabel: string | null
  reelStatus?: ReelStatus
}): Promise<Run> {
  const reelStatus = input.reelStatus ?? 'processing'

  const updatedRun = await prisma.run.update({
    where: { id: input.run.id },
    data: {
      status: input.status,
      phase: input.phase,
      headline: input.headline,
      startedAt: input.run.startedAt ?? new Date(),
    },
  })

  await prisma.reel.update({
    where: { id: input.run.reelId },
    data: { status: reelStatus },
  })

  await broadcastReelRunUpdated(
    input.userId,
    input.run.reelId,
    buildReelRunUpdatedPayload({
      run: updatedRun,
      userId: input.userId,
      reelStatus,
      signatureLabel: input.signatureLabel,
    }),
  )

  return updatedRun
}

async function failRun(run: Run, userId: string): Promise<void> {
  const updatedRun = await prisma.run.update({
    where: { id: run.id },
    data: {
      status: 'failed',
      headline: 'Run failed.',
      finishedAt: new Date(),
    },
  })

  await prisma.reel.update({
    where: { id: run.reelId },
    data: { status: 'failed' },
  })

  await broadcastReelRunUpdated(
    userId,
    run.reelId,
    buildReelRunUpdatedPayload({
      run: updatedRun,
      userId,
      reelStatus: 'failed',
    }),
  )
}

export const generateFirstPassTask = task({
  id: 'generate-first-pass',
  run: async (payload: { reelId: string; runId: string }) => {
    const reel = await prisma.reel.findUnique({
      where: { id: payload.reelId },
      include: {
        sourceClips: {
          select: {
            storageKey: true,
            mimeType: true,
          },
        },
      },
    })

    if (!reel) {
      logger.warn('Reel not found for first pass', payload)
      return { ok: false as const }
    }

    let run = await prisma.run.findUnique({
      where: { id: payload.runId },
    })

    if (!run) {
      logger.warn('Run not found for first pass', payload)
      return { ok: false as const }
    }

    let signatureLabel: string | null = null

    try {
      run = await advanceRun({
        run,
        userId: reel.userId,
        status: 'running',
        phase: 'ingest',
        headline: 'Ingesting footage…',
        signatureLabel,
      })
      await pause()

      const resolved = await resolveSignatureBook(reel)
      signatureLabel = resolved.label

      run = await prisma.run.update({
        where: { id: run.id },
        data: { resolvedSignatureId: resolved.book?.id ?? null },
      })

      run = await advanceRun({
        run,
        userId: reel.userId,
        status: 'running',
        phase: 'resolve_signature',
        headline: `Reading ${resolved.label} signature…`,
        signatureLabel,
      })
      await pause()

      const agentHeadline = await runFirstPassAgentHeadline(reel, resolved.instructions)

      if (agentHeadline) {
        run = await advanceRun({
          run,
          userId: reel.userId,
          status: 'running',
          phase: 'resolve_signature',
          headline: agentHeadline,
          signatureLabel,
        })
        await pause()
      }

      run = await advanceRun({
        run,
        userId: reel.userId,
        status: 'running',
        phase: 'generate_clips',
        headline: 'Generating clips…',
        signatureLabel,
      })
      await pause()

      run = await advanceRun({
        run,
        userId: reel.userId,
        status: 'running',
        phase: 'compose',
        headline: 'Composing first pass…',
        signatureLabel,
      })
      await pause()

      const stubMode = !isVidIqConfigured()
      let vidiqRefs: Record<string, unknown> = { stub: true }
      let mediaKey = reel.rawFootageKey

      if (!stubMode) {
        const clips = await callVidIqTool('vidiq_generate_clips', {
          sourceKey: reel.rawFootageKey,
        })
        const compose = await callVidIqTool('vidiq_compose', {
          sourceKey: reel.rawFootageKey,
          clips: clips.result,
        })

        vidiqRefs = {
          generate_clips: clips.result,
          compose: compose.result,
        }
      } else {
        void STUB_MEDIA_URL
      }

      const createdVersion = await prisma.$transaction(async (tx) => {
        const latest = await tx.version.findFirst({
          where: { reelId: reel.id },
          orderBy: { versionNumber: 'desc' },
          select: { versionNumber: true },
        })

        const version = await tx.version.create({
          data: {
            reelId: reel.id,
            versionNumber: (latest?.versionNumber ?? 0) + 1,
            source: 'initial_generate',
            mediaKey,
            vidiqRefs,
            createdFromPinIds: [],
          },
        })

        await tx.reel.update({
          where: { id: reel.id },
          data: { status: 'ready' },
        })

        return version
      })

      const mediaUrl = await resolveMediaReadUrl(createdVersion.mediaKey)

      const finishedRun = await prisma.run.update({
        where: { id: run.id },
        data: {
          status: 'succeeded',
          phase: 'attach_version',
          headline: 'First pass ready.',
          versionAfterId: createdVersion.id,
          finishedAt: new Date(),
        },
      })

      await broadcastReelRunUpdated(
        reel.userId,
        reel.id,
        buildReelRunUpdatedPayload({
          run: finishedRun,
          userId: reel.userId,
          reelStatus: 'ready',
          signatureLabel,
          versionNumber: createdVersion.versionNumber,
          mediaUrl,
          mediaMimeType: resolveMediaMimeType(
            createdVersion.mediaKey,
            reel.sourceClips,
          ),
        }),
      )

      logger.info('First pass complete', { reelId: reel.id, stubMode })

      return { ok: true as const, reelId: reel.id, stubMode }
    } catch (error) {
      logger.error('First pass failed', { reelId: reel.id, error })
      await failRun(run, reel.userId)
      throw error
    }
  },
})

export const reviseFromPinsTask = task({
  id: 'revise-from-pins',
  run: async (payload: {
    reelId: string
    versionId: string
    pinIds: string[]
  }) => {
    const version = await prisma.version.findUnique({
      where: { id: payload.versionId },
      include: {
        reel: {
          include: {
            sourceClips: {
              select: {
                storageKey: true,
                mimeType: true,
              },
            },
          },
        },
        pins: {
          where: { id: { in: payload.pinIds } },
        },
      },
    })

    if (!version) {
      logger.warn('Version not found for revision', payload)
      return { ok: false as const }
    }

    const run = await prisma.run.create({
      data: {
        reelId: version.reelId,
        kind: 'revision',
        status: 'running',
        phase: 'compose',
        headline: 'Applying pin revisions…',
        versionBeforeId: version.id,
        startedAt: new Date(),
      },
    })

    await broadcastReelRunUpdated(
      version.reel.userId,
      version.reelId,
      buildReelRunUpdatedPayload({
        run,
        userId: version.reel.userId,
        reelStatus: 'processing',
        signatureLabel: null,
      }),
    )

    const stubMode = !isVidIqConfigured()
    const mappedCalls: Record<string, unknown>[] = []
    const resolvedPinIds: string[] = []
    const unmappedPinIds: string[] = []

    const pinResults: Array<{
      pinId: string
      actionTag: typeof version.pins[number]['actionTag']
      vidiqCall: Record<string, unknown>
      success: boolean
      status: 'resolved' | 'unmapped'
    }> = []

    for (const pin of version.pins) {
      const mapped = mapPinToTool({
        actionTag: pin.actionTag,
        note: pin.note,
        timestampStart: pin.timestampStart,
        timestampEnd: pin.timestampEnd,
      })

      if (!mapped.ok) {
        unmappedPinIds.push(pin.id)
        pinResults.push({
          pinId: pin.id,
          actionTag: pin.actionTag,
          vidiqCall: { unmapped: true, reason: mapped.reason },
          success: false,
          status: 'unmapped',
        })
        continue
      }

      const callResult = stubMode
        ? { success: true, result: { stub: true, ...mapped.call } }
        : await callVidIqTool(mapped.call.tool, mapped.call.params)

      mappedCalls.push({
        pinId: pin.id,
        ...mapped.call,
        result: callResult.result,
      })

      if (callResult.success) {
        resolvedPinIds.push(pin.id)
      } else {
        unmappedPinIds.push(pin.id)
      }

      pinResults.push({
        pinId: pin.id,
        actionTag: pin.actionTag,
        vidiqCall: mapped.call,
        success: callResult.success,
        status: callResult.success ? 'resolved' : 'unmapped',
      })
    }

    const composeResult = stubMode
      ? { success: true, result: { stub: true } }
      : await callVidIqTool('vidiq_compose', {
          sourceKey: version.mediaKey,
          edits: mappedCalls,
        })

    const nextVersion = await prisma.$transaction(async (tx) => {
      const created = await tx.version.create({
        data: {
          reelId: version.reelId,
          versionNumber: version.versionNumber + 1,
          source: 'revision',
          mediaKey: version.mediaKey,
          vidiqRefs: {
            stub: stubMode,
            edits: mappedCalls,
            compose: composeResult.result,
          },
          createdFromPinIds: resolvedPinIds,
        },
      })

      for (const result of pinResults) {
        await tx.pin.update({
          where: { id: result.pinId },
          data: { status: result.status },
        })

        await tx.tasteLogEntry.create({
          data: {
            pinId: result.pinId,
            actionTag: result.actionTag,
            vidiqCall: result.vidiqCall,
            versionBeforeId: version.id,
            versionAfterId: created.id,
            success: result.success && composeResult.success,
          },
        })
      }

      await tx.reel.update({
        where: { id: version.reelId },
        data: { status: 'ready' },
      })

      return created
    })

    const mediaUrl = await resolveMediaReadUrl(nextVersion.mediaKey)

    const finishedRun = await prisma.run.update({
      where: { id: run.id },
      data: {
        status: 'succeeded',
        phase: 'attach_version',
        headline: 'First pass ready.',
        versionAfterId: nextVersion.id,
        finishedAt: new Date(),
      },
    })

    await broadcastReelRunUpdated(
      version.reel.userId,
      version.reelId,
      buildReelRunUpdatedPayload({
        run: finishedRun,
        userId: version.reel.userId,
        reelStatus: 'ready',
        versionNumber: nextVersion.versionNumber,
        mediaUrl,
        mediaMimeType: resolveMediaMimeType(
          nextVersion.mediaKey,
          version.reel.sourceClips,
        ),
      }),
    )

    logger.info('Revision complete', {
      reelId: payload.reelId,
      versionId: nextVersion.id,
      stubMode,
    })

    return {
      ok: true as const,
      versionId: nextVersion.id,
      stubMode,
    }
  },
})
