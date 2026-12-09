// Route-safe: imported by the review services on the Worker. ffmpeg extraction lives in
// ./reviewFramesExtract, which only the Trigger task loads.
import { idempotencyKeys, tasks } from '@trigger.dev/sdk'

/** Where a change lands in the result render: the agent's own time first, then footage usage, then the note. */
export function afterFrameTime(check: { timeSeconds: number; resultTimeSeconds: number | null }, usageTimeSeconds: number | null): number {
  return check.resultTimeSeconds ?? usageTimeSeconds ?? check.timeSeconds
}

/** Keep the seek inside the clip so ffmpeg always has a frame to return. */
export function clampFrameTime(seconds: number, durationSeconds: number | null): number {
  const start = Math.max(0, seconds)
  return durationSeconds && durationSeconds > 0.2 ? Math.min(start, durationSeconds - 0.1) : start
}

/** Stills live next to the result take's shadow, one pair per note. */
export function frameKey(siblingKey: string, checkId: string, side: 'before' | 'after'): string {
  return siblingKey.replace(/[^/]+$/, `${checkId}.${side}.jpg`)
}

/**
 * Queue extraction once the render is linked, and again when the batch is delivered so notes
 * replied after linking (and any result_time_seconds) get their stills. Never fails the caller.
 */
export async function queueReviewFrames(batchId: string, reason: 'linked' | 'delivered'): Promise<void> {
  try {
    const key = await idempotencyKeys.create(`review-frames-${batchId}-${reason}`, { scope: 'global' })
    await tasks.trigger('extract-review-frames', { batchId }, { idempotencyKey: key })
  } catch (error) {
    console.warn('[review-frames] Could not queue extraction', { batchId, reason, message: error instanceof Error ? error.message : String(error) })
  }
}
