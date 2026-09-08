import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

import type { SourceClip } from '@prisma/client'

import { isImageMimeType } from '../../lib/mediaKind'
import { prisma } from '../../lib/prisma'
import { broadcastSourceClipUpdated } from '../../lib/broadcast'
import { readUploadBuffer, storeUploadBuffer } from '../uploads/mediaUploadService'
import { extractPosterJpegFromVideo } from './reelPoster'
import { buildSourceClipUpdatedPayload } from './sourceClipBroadcast'

function posterKeyForClip(clipId: string): string {
  return `posters/clips/${clipId}.jpg`
}

export async function storeSourceClipPoster(
  clip: SourceClip,
  userId: string,
): Promise<string | null> {
  if (isImageMimeType(clip.mimeType)) {
    const updated = await prisma.sourceClip.update({
      where: { id: clip.id },
      data: { posterKey: clip.storageKey },
    })

    await broadcastSourceClipUpdated(
      userId,
      clip.reelId,
      await buildSourceClipUpdatedPayload(updated),
    )

    return clip.storageKey
  }

  if (!clip.mimeType.startsWith('video/')) {
    return null
  }

  const buffer = await readUploadBuffer(clip.storageKey)
  const dir = await mkdtemp(join(tmpdir(), 'clip-poster-'))
  const extension = extname(clip.originalFilename) || '.mp4'
  const path = join(dir, `source${extension}`)

  try {
    await writeFile(path, buffer)
    const jpeg = await extractPosterJpegFromVideo(path, clip.durationSeconds)
    const posterKey = posterKeyForClip(clip.id)
    await storeUploadBuffer(posterKey, jpeg, 'image/jpeg')

    const updated = await prisma.sourceClip.update({
      where: { id: clip.id },
      data: { posterKey },
    })

    await broadcastSourceClipUpdated(
      userId,
      clip.reelId,
      await buildSourceClipUpdatedPayload(updated),
    )

    return posterKey
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
