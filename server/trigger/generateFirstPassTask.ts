import { logger, task } from '@trigger.dev/sdk'
import {
  broadcastReelStatusUpdated,
  broadcastVersionReady,
} from '../lib/broadcast'
import { prisma } from '../lib/prisma'
import {
  callVidIqTool,
  isVidIqConfigured,
  mapPinToTool,
} from '../services/vidiq/mapPinToTool'

export const generateFirstPassTask = task({
  id: 'generate-first-pass',
  run: async (payload: { reelId: string }) => {
    const reel = await prisma.reel.findUnique({
      where: { id: payload.reelId },
    })

    if (!reel) {
      logger.warn('Reel not found for first pass', payload)
      return { ok: false as const }
    }

    const stubMode = !isVidIqConfigured()
    let vidiqRefs: Record<string, unknown> = { stub: true }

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
    }

    const mediaKey = reel.rawFootageKey

    const createdVersion = await prisma.$transaction(async (tx) => {
      const version = await tx.version.create({
        data: {
          reelId: reel.id,
          versionNumber: 1,
          source: 'initial_generate',
          mediaKey,
          vidiqRefs,
          createdFromPinIds: [],
        },
      })

      await tx.reel.update({
        where: { id: reel.id },
        data: { status: stubMode ? 'ready' : 'ready' },
      })

      return version
    })

    await broadcastReelStatusUpdated(reel.id, 'ready')
    await broadcastVersionReady(
      reel.id,
      createdVersion.id,
      createdVersion.versionNumber,
    )

    logger.info('First pass complete', { reelId: reel.id, stubMode })

    return { ok: true as const, reelId: reel.id, stubMode }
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
        reel: true,
        pins: {
          where: { id: { in: payload.pinIds } },
        },
      },
    })

    if (!version) {
      logger.warn('Version not found for revision', payload)
      return { ok: false as const }
    }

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

    await broadcastReelStatusUpdated(version.reelId, 'ready')
    await broadcastVersionReady(
      version.reelId,
      nextVersion.id,
      nextVersion.versionNumber,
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
