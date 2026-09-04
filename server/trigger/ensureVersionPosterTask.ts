import { logger, task } from '@trigger.dev/sdk'

import {
  broadcastReelRunUpdated,
  buildReelRunUpdatedPayload,
} from '../lib/broadcast'
import { prisma } from '../lib/prisma'
import { ensureVersionPoster } from '../services/reels/reelPoster'

export const ensureVersionPosterTask = task({
  id: 'ensure-version-poster',
  run: async (payload: { versionId: string }) => {
    const poster = await ensureVersionPoster(payload.versionId)

    if (!poster) {
      logger.warn('Version not found for poster', payload)
      return { ok: false as const }
    }

    const version = await prisma.version.findUnique({
      where: { id: payload.versionId },
      include: {
        reel: {
          select: {
            userId: true,
            status: true,
          },
        },
      },
    })

    if (version) {
      const run = await prisma.run.findFirst({
        where: { reelId: version.reelId },
        orderBy: { createdAt: 'desc' },
      })

      if (run) {
        await broadcastReelRunUpdated(
          version.reel.userId,
          version.reelId,
          buildReelRunUpdatedPayload({
            run,
            userId: version.reel.userId,
            reelStatus: version.reel.status,
            versionNumber: version.versionNumber,
            posterUrl: poster.posterUrl,
          }),
        )
      }
    }

    logger.info('Poster ready', {
      versionId: payload.versionId,
      posterKey: poster.posterKey,
    })

    return { ok: true as const, posterKey: poster.posterKey }
  },
})
