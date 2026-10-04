import { logger, task } from '@trigger.dev/sdk'

/** Retired with the in-app edit loop. Kept so existing task ids do not break deploys. */
export const renderReelVersionTask = task({
  id: 'render-reel-version',
  maxDuration: 60,
  run: async (payload: { versionId: string }) => {
    logger.warn('render-reel-version is retired', payload)
    return { ok: false as const, reason: 'retired' as const }
  },
})
