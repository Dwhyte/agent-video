import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { idempotencyKeys, tasks } from '@trigger.dev/sdk'
import { prisma } from '../../lib/prisma'
import { broadcast, userChannel } from '../../lib/broadcast'
import { isR2Configured, localUploadPath, signObjectGetUrl, uploadObjectFromPath } from '../uploads/mediaUploadService'
import { resolveFfmpegPath } from './shadowEncode'

const execFileAsync = promisify(execFile)

type FrameSource = {
  proxyStatus: string
  proxyR2Key: string | null
  originalR2Key: string
  durationSeconds: number | null
}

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

// Server-side read only. Prefer the 540p shadow; fall back to the original while it encodes.
async function inputFor(take: FrameSource): Promise<string> {
  const key = take.proxyStatus === 'ready' && take.proxyR2Key ? take.proxyR2Key : take.originalR2Key
  return isR2Configured() ? signObjectGetUrl(key, 3600) : localUploadPath(key)
}

async function grabFrame(input: string, seconds: number, outputPath: string): Promise<void> {
  await execFileAsync(
    resolveFfmpegPath(),
    ['-hide_banner', '-loglevel', 'error', '-y', '-ss', seconds.toFixed(3), '-i', input, '-frames:v', '1', '-vf', 'scale=180:-2', '-q:v', '4', outputPath],
    { timeout: 120_000, maxBuffer: 2 * 1024 * 1024 },
  )
}

/**
 * Before/after stills for every note in a review batch: the source take at the note's time,
 * the result take where the change landed. Failures leave the keys null; the thread still renders.
 */
export async function extractReviewFrames(batchId: string): Promise<{ extracted: number; failed: number }> {
  const batch = await prisma.reviewBatch.findUnique({
    where: { id: batchId },
    include: { sourceTake: true, resultTake: true, checks: { include: { footageUsages: { orderBy: { createdAt: 'desc' }, take: 1 } } } },
  })

  const result = batch?.resultTake
  // Stills sit next to the shadow; a render without one (yet) uses the original's folder.
  const proxyKey = result?.proxyR2Key || result?.originalR2Key

  if (!batch || !result || result.deletedAt || !proxyKey) {
    return { extracted: 0, failed: 0 }
  }

  const source = batch.sourceTake
  const [beforeInput, afterInput] = await Promise.all([inputFor(source), inputFor(result)])
  const workDir = await mkdtemp(join(tmpdir(), 'review-frames-'))
  let extracted = 0
  let failed = 0

  try {
    for (const check of batch.checks) {
      const keys: { beforeFrameKey?: string; afterFrameKey?: string } = {}
      const sides = [
        { side: 'before' as const, input: beforeInput, at: clampFrameTime(check.timeSeconds, source.durationSeconds) },
        { side: 'after' as const, input: afterInput, at: clampFrameTime(afterFrameTime(check, check.footageUsages[0]?.timeSeconds ?? null), result.durationSeconds) },
      ]

      for (const { side, input, at } of sides) {
        const path = join(workDir, `${check.id}.${side}.jpg`)
        const key = frameKey(proxyKey, check.id, side)

        try {
          await grabFrame(input, at, path)
          await uploadObjectFromPath(key, path, 'image/jpeg')
          keys[side === 'before' ? 'beforeFrameKey' : 'afterFrameKey'] = key
          extracted += 1
        } catch (error) {
          failed += 1
          console.warn('[review-frames] Frame failed', { checkId: check.id, side, message: error instanceof Error ? error.message.slice(0, 300) : String(error) })
        }
      }

      if (keys.beforeFrameKey || keys.afterFrameKey) {
        await prisma.check.update({ where: { id: check.id }, data: keys })
      }
    }
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }

  if (extracted > 0) {
    // Same event reviewService sends; inlined so this module doesn't import the review service back.
    await broadcast(userChannel(batch.userId), 'ProjectReviewUpdated', { projectId: batch.projectId, updatedAt: new Date().toISOString() })
  }

  return { extracted, failed }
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
