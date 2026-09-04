import { logger, task } from '@trigger.dev/sdk'
import { mkdir, readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'

import {
  broadcastReelRunUpdated,
  buildReelRunUpdatedPayload,
} from '../lib/broadcast'
import { resolveMediaMimeType } from '../lib/mediaKind'
import { prisma } from '../lib/prisma'
import {
  compositionFromSourceClips,
  hydrateRemotionProps,
  resolve,
} from '../services/reels/composition'
import { ensureVersionPoster } from '../services/reels/reelPoster'
import {
  generateStorageKey,
  isR2Configured,
  resolveMediaReadUrl,
  storeDirectUpload,
  storeUploadBuffer,
} from '../services/uploads/mediaUploadService'

const repoRoot = process.env.REMOTION_PROJECT_ROOT ?? process.cwd()
const compositionId = process.env.REMOTION_COMPOSITION_ID ?? 'Reel'

async function renderToFile(
  inputProps: Record<string, unknown>,
  outputPath: string,
): Promise<void> {
  const [{ bundle }, { renderMedia, selectComposition }] = await Promise.all([
    import('@remotion/bundler'),
    import('@remotion/renderer'),
  ])

  const entryPoint = join(repoRoot, 'app/remotion/index.ts')
  const bundled = await bundle({
    entryPoint,
    webpackOverride: (config) => config,
  })

  const composition = await selectComposition({
    serveUrl: bundled,
    id: compositionId,
    inputProps,
  })

  await renderMedia({
    composition,
    serveUrl: bundled,
    codec: 'h264',
    outputLocation: outputPath,
    inputProps,
  })
}

export const renderReelVersionTask = task({
  id: 'render-reel-version',
  maxDuration: 3600,
  run: async (payload: { versionId: string }) => {
    const version = await prisma.version.findUnique({
      where: { id: payload.versionId },
      include: {
        reel: {
          include: {
            sourceClips: {
              orderBy: { sort: 'asc' },
            },
          },
        },
      },
    })

    if (!version) {
      logger.warn('Version not found for render', payload)
      return { ok: false as const }
    }

    const run = await prisma.run.create({
      data: {
        reelId: version.reelId,
        kind: 'revision',
        status: 'running',
        phase: 'compose',
        headline: 'Publishing…',
        versionBeforeId: version.id,
        startedAt: new Date(),
      },
    })

    await broadcastReelRunUpdated(
      version.reel.userId,
      version.reelId,
      buildReelRunUpdatedPayload({
        run,
        userId: version.reel.userId,
        reelStatus: 'processing',
        signatureLabel: null,
      }),
    )

    try {
      const composition =
        resolve(version.composition as Parameters<typeof resolve>[0])
        ?? compositionFromSourceClips(version.reel.sourceClips)

      const props = await hydrateRemotionProps(
        composition,
        version.reel.sourceClips.map((clip) => ({
          id: clip.id,
          storageKey: clip.storageKey,
        })),
        resolveMediaReadUrl,
        process.env.REMOTION_FALLBACK_VIDEO_URL ?? null,
      )

      if (!props) {
        throw new Error('Unable to hydrate Remotion props.')
      }

      const tempDir = join(repoRoot, '.data', 'renders')
      await mkdir(tempDir, { recursive: true })
      const outputPath = join(tempDir, `${version.id}.mp4`)

      await renderToFile(props as unknown as Record<string, unknown>, outputPath)

      const buffer = await readFile(outputPath)
      const mediaKey = generateStorageKey(`${version.reelId}.mp4`, 'renders')

      if (isR2Configured()) {
        await storeUploadBuffer(mediaKey, buffer, 'video/mp4')
      } else {
        await storeDirectUpload(mediaKey, buffer)
      }

      const poster = await ensureVersionPoster(version.id, {
        videoPath: outputPath,
        force: true,
      }).catch((error) => {
        logger.warn('Poster extract failed', {
          versionId: version.id,
          error: error instanceof Error ? error.message : String(error),
        })
        return null
      })

      await unlink(outputPath).catch(() => undefined)

      const updated = await prisma.version.update({
        where: { id: version.id },
        data: {
          mediaKey,
          renderStale: false,
          ...(poster?.posterKey ? { posterKey: poster.posterKey } : {}),
        },
      })

      await prisma.reel.update({
        where: { id: version.reelId },
        data: { status: 'approved' },
      })

      const mediaUrl = await resolveMediaReadUrl(updated.mediaKey)
      const posterUrl =
        poster?.posterUrl
        ?? (updated.posterKey ? await resolveMediaReadUrl(updated.posterKey) : null)

      const finishedRun = await prisma.run.update({
        where: { id: run.id },
        data: {
          status: 'succeeded',
          phase: 'attach_version',
          headline: 'Published.',
          versionAfterId: updated.id,
          finishedAt: new Date(),
        },
      })

      await broadcastReelRunUpdated(
        version.reel.userId,
        version.reelId,
        buildReelRunUpdatedPayload({
          run: finishedRun,
          userId: version.reel.userId,
          reelStatus: 'approved',
          versionNumber: updated.versionNumber,
          mediaUrl,
          mediaMimeType: resolveMediaMimeType(
            updated.mediaKey,
            version.reel.sourceClips,
          ),
          posterUrl,
        }),
      )

      logger.info('Render complete', {
        versionId: version.id,
        mediaKey,
      })

      return { ok: true as const, mediaKey }
    } catch (error) {
      await prisma.run.update({
        where: { id: run.id },
        data: {
          status: 'failed',
          headline: 'Publish failed.',
          finishedAt: new Date(),
        },
      })

      await prisma.reel.update({
        where: { id: version.reelId },
        data: { status: 'ready' },
      })

      throw error
    }
  },
})
