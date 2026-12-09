import { logger, task } from '@trigger.dev/sdk'
import { extractReviewFrames } from '../services/studio/reviewFramesExtract'

/** Before/after stills for a delivered review batch. Best effort: missing stills only hide the strip. */
export const extractReviewFramesTask = task({
  id: 'extract-review-frames',
  machine: 'small-2x',
  maxDuration: 600,
  retry: {
    maxAttempts: 2,
  },
  run: async (payload: { batchId: string }) => {
    const result = await extractReviewFrames(payload.batchId)
    logger.info('extract-review-frames finished', { batchId: payload.batchId, ...result })
    return result
  },
})
