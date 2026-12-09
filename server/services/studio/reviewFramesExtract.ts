// Node-only (ffmpeg + temp files). Loaded by the extract-review-frames Trigger task only.
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { prisma } from '../../lib/prisma'
import { broadcast, userChannel } from '../../lib/broadcast'
import { isR2Configured, signObjectGetUrl } from '../uploads/mediaUploadService'
import { localUploadPath, uploadObjectFromPath } from '../uploads/fileUpload'
import { afterFrameTime, clampFrameTime, frameKey } from './reviewFrames'
import { resolveFfmpegPath } from './shadowEncode'

const execFileAsync = promisify(execFile)

type FrameSource = {
  proxyStatus: string
  proxyR2Key: string | null
  originalR2Key: string
  durationSeconds: number | null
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
