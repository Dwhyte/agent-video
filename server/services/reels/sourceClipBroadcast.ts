import type { SourceClip } from '@prisma/client'

import { sizeBytesToNumber } from '../../lib/sizeBytes'
import { resolveMediaReadUrl } from '../uploads/mediaUploadService'
import { clipDisplayName } from './clipDisplayName'

export type SourceClipUpdatedPayload = {
  reelId: string
  clipId: string
  sort: number
  ingestState: string
  name: string
  durationSeconds: number | null
  transcript: string | null
  posterUrl: string | null
  bytesReceived: number
  sizeBytes: number
  error: string | null
  updatedAt: string
}

export async function buildSourceClipUpdatedPayload(
  clip: SourceClip,
): Promise<SourceClipUpdatedPayload> {
  const posterUrl = clip.posterKey
    ? await resolveMediaReadUrl(clip.posterKey)
    : null

  return {
    reelId: clip.reelId,
    clipId: clip.id,
    sort: clip.sort,
    ingestState: clip.ingestState,
    name: clipDisplayName(clip.originalFilename),
    durationSeconds: clip.durationSeconds,
    transcript: clip.transcript,
    posterUrl,
    bytesReceived: sizeBytesToNumber(clip.bytesReceived),
    sizeBytes: sizeBytesToNumber(clip.sizeBytes),
    error: clip.ingestError,
    updatedAt: clip.updatedAt.toISOString(),
  }
}
