import { logger, task } from '@trigger.dev/sdk'
import { prisma } from '../lib/prisma'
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
  run: async (payload: { takeId: string }) => {
    const take = await prisma.take.findUnique({
      where: { id: payload.takeId },
    })

    if (!take) {
      logger.warn('create-shadow: take not found', { takeId: payload.takeId })
      return { ok: false as const, reason: 'not_found' }
    }

    if (!take.mediaType.startsWith('video/')) {
      return { ok: false as const, reason: 'not_video' }
    }

    if (!take.originalR2Key || !take.proxyR2Key) {
      throw new Error('Take is missing storage keys for shadow encode.')
    }

    await prisma.take.update({
      where: { id: take.id },
      data: { proxyStatus: 'processing', encodeError: null },
    })

    try {
      const result = await runShadowEncodeForTake({
        originalR2Key: take.originalR2Key,
        proxyR2Key: take.proxyR2Key,
      })

      await prisma.take.update({
        where: { id: take.id },
        data: {
          proxyStatus: 'ready',
          encodeError: null,
          durationSeconds: result.durationSeconds,
          width: result.width,
          height: result.height,
        },
      })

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

      await prisma.take.update({
        where: { id: take.id },
        data: {
          proxyStatus: 'failed',
          encodeError: message,
        },
      })

      logger.error('create-shadow failed', { takeId: take.id, message })

      throw error
    }
  },
})
