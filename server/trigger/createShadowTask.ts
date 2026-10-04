import { logger, task } from '@trigger.dev/sdk'
import { prisma } from '../lib/prisma'

const SCAFFOLD_MESSAGE =
  'Shadow encode is not wired yet (ffmpeg build extension pending). Original is stored in R2.'

export const createShadowTask = task({
  id: 'create-shadow',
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

    await prisma.take.update({
      where: { id: take.id },
      data: { proxyStatus: 'processing', encodeError: null },
    })

    await prisma.take.update({
      where: { id: take.id },
      data: {
        proxyStatus: 'failed',
        encodeError: SCAFFOLD_MESSAGE,
      },
    })

    logger.info('create-shadow scaffold finished', { takeId: take.id })

    return { ok: true as const, scaffold: true as const, takeId: take.id }
  },
})
