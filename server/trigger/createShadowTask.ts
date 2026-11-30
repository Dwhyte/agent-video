import { logger, task } from '@trigger.dev/sdk'
import { prisma } from '../lib/prisma'
import { publishTakeUpdated } from '../services/review/takeUpdates'
import { runShadowEncodeForTake } from '../services/studio/shadowEncode'

function encodeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim().slice(0, 2000)
  }

  return 'Shadow encode failed.'
}

export const createShadowTask = task({
  id: 'create-shadow',
  machine: 'medium-2x',
  maxDuration: 3600,
  retry: {
    maxAttempts: 1,
  },
  run: async (payload: { takeId: string; shadowAttempt?: number }) => {
    const take = await prisma.take.findUnique({
      where: { id: payload.takeId },
    })

    if (!take || take.deletedAt || (payload.shadowAttempt !== undefined && payload.shadowAttempt !== take.shadowAttempt)) {
      logger.warn('create-shadow: take not found', { takeId: payload.takeId })
      return { ok: false as const, reason: 'not_found' }
    }

    if (!take.mediaType.startsWith('video/')) {
      return { ok: false as const, reason: 'not_video' }
    }

    if (!take.originalR2Key || !take.proxyR2Key) {
      throw new Error('Take is missing storage keys for shadow encode.')
    }

    const claimed = await prisma.take.updateMany({
      where: { id: take.id, shadowAttempt: take.shadowAttempt, deletedAt: null, proxyStatus: 'pending', reel: { deletedAt: null } },
      data: { proxyStatus: 'processing', encodeError: null },
    })

    if (claimed.count !== 1) return { ok: false as const, reason: 'not_pending' }
    await publishTakeUpdated(take.id)

    try {
      const result = await runShadowEncodeForTake({
        originalR2Key: take.originalR2Key,
        proxyR2Key: take.proxyR2Key,
        posterR2Key: take.posterR2Key ? undefined : take.proxyR2Key.replace(/\.mp4$/, '.jpg'),
      })

      await prisma.take.updateMany({
        where: { id: take.id, shadowAttempt: take.shadowAttempt, deletedAt: null },
        data: {
          proxyStatus: 'ready',
          encodeError: null,
          durationSeconds: result.durationSeconds,
          posterR2Key: take.posterR2Key ?? result.posterR2Key,
          filmstripR2Key: result.filmstripR2Key ?? null,
          width: result.width,
          height: result.height,
        },
      })

      await publishTakeUpdated(take.id)

      logger.info('create-shadow finished', {
        takeId: take.id,
        outputBytes: result.outputBytes,
        durationSeconds: result.durationSeconds,
      })

      return {
        ok: true as const,
        takeId: take.id,
        outputBytes: result.outputBytes,
      }
    } catch (error) {
      const message = encodeErrorMessage(error)

      await prisma.take.updateMany({
        where: { id: take.id, shadowAttempt: take.shadowAttempt, deletedAt: null },
        data: {
          proxyStatus: 'failed',
          encodeError: message,
        },
      })

      await publishTakeUpdated(take.id)

      logger.error('create-shadow failed', { takeId: take.id, message })

      throw error
    }
  },
})
