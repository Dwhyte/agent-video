import { logger, task } from '@trigger.dev/sdk'
import type { Prisma, ReelStatus, Run, RunPhase, RunStatus } from '@prisma/client'
import {
  broadcastReelRunUpdated,
  buildReelRunUpdatedPayload,
} from '../lib/broadcast'
import { prisma } from '../lib/prisma'
import { runFirstPassAgentHeadline } from '../services/ai/firstPassAgent'
import { resolveSignatureBook } from '../services/signature/resolveSignatureBook'
import { resolveMediaMimeType } from '../lib/mediaKind'
import { ensureVersionPoster } from '../services/reels/reelPoster'
import { resolveMediaReadUrl } from '../services/uploads/mediaUploadService'
import {
  applyPatches,
  compositionFromSourceClips,
  execute,
  mapPin,
  normalize,
  resolve,
} from '../services/reels/composition'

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
          orderBy: { sort: 'asc' },
          select: {
            id: true,
            storageKey: true,
            mimeType: true,
            durationSeconds: true,
            sort: true,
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

      const mediaKey = reel.rawFootageKey
      const composition = compositionFromSourceClips(reel.sourceClips)

      const createdVersion = await prisma.$transaction(async (tx) => {
        const existing = await tx.version.findFirst({
          where: { reelId: reel.id },
          orderBy: { versionNumber: 'desc' },
        })

        if (existing) {
          const updated = await tx.version.update({
            where: { id: existing.id },
            data: {
              mediaKey,
              composition: composition as unknown as Prisma.InputJsonValue,
              renderStale: true,
              source: 'initial_generate',
            },
          })

          await tx.reel.update({
            where: { id: reel.id },
            data: { status: 'ready' },
          })

          return updated
        }

        const version = await tx.version.create({
          data: {
            reelId: reel.id,
            versionNumber: 1,
            source: 'initial_generate',
            mediaKey,
            composition: composition as unknown as Prisma.InputJsonValue,
            renderStale: true,
            vidiqRefs: {},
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
      const poster = await ensureVersionPoster(createdVersion.id).catch((error) => {
        logger.warn('Poster extract failed', {
          versionId: createdVersion.id,
          error: error instanceof Error ? error.message : String(error),
        })
        return null
      })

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
          posterUrl: poster?.posterUrl ?? null,
        }),
      )

      logger.info('First pass complete', { reelId: reel.id })

      return { ok: true as const, reelId: reel.id }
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
              orderBy: { sort: 'asc' },
              select: {
                id: true,
                storageKey: true,
                mimeType: true,
                durationSeconds: true,
                sort: true,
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

    const baseComposition =
      resolve(version.composition as Parameters<typeof resolve>[0])
      ?? compositionFromSourceClips(version.reel.sourceClips)

    let workingComposition = normalize(baseComposition)
    const resolvedPinIds: string[] = []
    const unmappedPinIds: string[] = []

    const pinResults: Array<{
      pinId: string
      actionTag: typeof version.pins[number]['actionTag']
      resultingCompositionPatch: Record<string, unknown> | null
      success: boolean
      status: 'resolved' | 'unmapped'
    }> = []

    for (const pin of version.pins) {
      const mapped = mapPin(
        workingComposition,
        pin.actionTag,
        pin.timestampStart,
        pin.note,
      )

      if (mapped.status === 'unmappable') {
        unmappedPinIds.push(pin.id)
        pinResults.push({
          pinId: pin.id,
          actionTag: pin.actionTag,
          resultingCompositionPatch: null,
          success: false,
          status: 'unmapped',
        })
        continue
      }

      try {
        if (mapped.ops.length > 0) {
          workingComposition = execute(workingComposition, mapped.ops)
        }

        if (mapped.patches.length > 0) {
          workingComposition = applyPatches(workingComposition, mapped.patches)
        }

        resolvedPinIds.push(pin.id)
        pinResults.push({
          pinId: pin.id,
          actionTag: pin.actionTag,
          resultingCompositionPatch: mapped.resultingCompositionPatch,
          success: true,
          status: 'resolved',
        })
      } catch (error) {
        unmappedPinIds.push(pin.id)
        pinResults.push({
          pinId: pin.id,
          actionTag: pin.actionTag,
          resultingCompositionPatch: null,
          success: false,
          status: 'unmapped',
        })
        logger.warn('Pin apply failed', {
          pinId: pin.id,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    const nextVersion = await prisma.$transaction(async (tx) => {
      const created = await tx.version.create({
        data: {
          reelId: version.reelId,
          versionNumber: version.versionNumber + 1,
          source: 'revision',
          mediaKey: version.mediaKey,
          posterKey: version.posterKey,
          composition: workingComposition as unknown as Prisma.InputJsonValue,
          renderStale: true,
          vidiqRefs: {},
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
            resultingCompositionPatch:
              result.resultingCompositionPatch as Prisma.InputJsonValue | null,
            versionBeforeId: version.id,
            versionAfterId: created.id,
            success: result.success,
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
    const posterUrl = nextVersion.posterKey
      ? await resolveMediaReadUrl(nextVersion.posterKey)
      : (await ensureVersionPoster(nextVersion.id).catch(() => null))?.posterUrl ?? null

    const finishedRun = await prisma.run.update({
      where: { id: run.id },
      data: {
        status: 'succeeded',
        phase: 'attach_version',
        headline: 'Revision ready.',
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
        posterUrl,
      }),
    )

    logger.info('Revision complete', {
      reelId: payload.reelId,
      versionId: nextVersion.id,
      resolvedPinIds,
      unmappedPinIds,
    })

    return {
      ok: true as const,
      versionId: nextVersion.id,
      resolvedPinIds,
      unmappedPinIds,
    }
  },
})
