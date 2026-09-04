import { randomBytes } from 'node:crypto'

import type { Prisma } from '@prisma/client'

import {
  broadcastReelVersionUpdated,
  buildReelVersionUpdatedPayload,
} from '../../lib/broadcast'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { applyPatches, compositionFromSourceClips, normalize, resolve } from './composition'
import type { CaptionItem } from './composition/types'

export type AddCaptionInput = {
  reelId: string
  text: string
  start?: number
  duration?: number
  x?: number
  y?: number
  fontSize?: number
}

export type AddCaptionResult =
  | {
      ok: true
      caption: CaptionItem
      versionNumber: number
      versionId: string
    }
  | {
      ok: false
      error: string
    }

function defaultFontSize(width: number): number {
  return Math.round(width * 0.045)
}

export async function addCaptionRevision(
  userId: string,
  input: AddCaptionInput,
): Promise<AddCaptionResult> {
  const trimmedText = input.text.trim()

  if (trimmedText === '') {
    return { ok: false, error: 'Caption text is required.' }
  }

  const reel = await prisma.reel.findFirst({
    where: { id: input.reelId, userId, deletedAt: null },
    include: {
      sourceClips: {
        orderBy: { sort: 'asc' },
        select: {
          id: true,
          durationSeconds: true,
          sort: true,
        },
      },
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
      },
    },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  const version = reel.versions[0]

  if (!version) {
    return { ok: false, error: 'Reel has no version yet.' }
  }

  const baseComposition =
    resolve(version.composition as Parameters<typeof resolve>[0])
    ?? compositionFromSourceClips(reel.sourceClips)

  const document = normalize(baseComposition)
  const start = Math.max(0, input.start ?? 1)
  const duration = Math.max(0.8, input.duration ?? 2.4)
  const x = input.x ?? 50
  const y = input.y ?? 84
  const fontSize = input.fontSize ?? defaultFontSize(document.size.width)

  const caption: CaptionItem = {
    id: `cap-${randomBytes(4).toString('hex')}`,
    start: Math.round(start * 100) / 100,
    duration: Math.round(duration * 100) / 100,
    text: trimmedText,
    x,
    y,
    fontSize,
  }

  const workingComposition = applyPatches(document, [
    {
      op: 'add',
      path: '/tracks/caption',
      value: caption,
    },
  ])

  const created = await prisma.version.create({
    data: {
      reelId: reel.id,
      versionNumber: version.versionNumber + 1,
      source: 'revision',
      mediaKey: version.mediaKey,
      composition: workingComposition as unknown as Prisma.InputJsonValue,
      renderStale: true,
      vidiqRefs: {},
      createdFromPinIds: [],
    },
    select: {
      id: true,
      versionNumber: true,
    },
  })

  await broadcastReelVersionUpdated(
    userId,
    reel.id,
    buildReelVersionUpdatedPayload({
      reelId: reel.id,
      versionId: created.id,
      versionNumber: created.versionNumber,
      reelStatus: reel.status,
    }),
  )

  return {
    ok: true,
    caption,
    versionNumber: created.versionNumber,
    versionId: created.id,
  }
}

export type UpdateCaptionPositionInput = {
  reelId: string
  captionId: string
  x: number
  y: number
  versionId?: string
}

export async function updateCaptionPositionRevision(
  userId: string,
  input: UpdateCaptionPositionInput,
): Promise<AddCaptionResult> {
  const reel = await prisma.reel.findFirst({
    where: { id: input.reelId, userId, deletedAt: null },
    select: {
      id: true,
      status: true,
      versions: {
        where: input.versionId ? { id: input.versionId } : undefined,
        orderBy: { versionNumber: 'desc' },
        take: 1,
      },
    },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  const version = input.versionId
    ? reel.versions[0]
    : reel.versions[0]

  if (!version) {
    return { ok: false, error: 'Reel has no version yet.' }
  }

  const document = normalize(
    resolve(version.composition as Parameters<typeof resolve>[0]) as Parameters<typeof normalize>[0],
  )
  const captionIndex = document.tracks.caption.findIndex(
    (item) => item.id === input.captionId,
  )

  if (captionIndex === -1) {
    return { ok: false, error: 'Caption not found on this version.' }
  }

  const x = Math.min(100, Math.max(0, input.x))
  const y = Math.min(100, Math.max(0, input.y))

  const workingComposition = applyPatches(document, [
    {
      op: 'replace',
      path: `/tracks/caption/${captionIndex}/x`,
      value: x,
    },
    {
      op: 'replace',
      path: `/tracks/caption/${captionIndex}/y`,
      value: y,
    },
  ])

  const caption = workingComposition.tracks.caption[captionIndex]!

  const created = await prisma.version.create({
    data: {
      reelId: reel.id,
      versionNumber: version.versionNumber + 1,
      source: 'revision',
      mediaKey: version.mediaKey,
      composition: workingComposition as unknown as Prisma.InputJsonValue,
      renderStale: true,
      vidiqRefs: {},
      createdFromPinIds: [],
    },
    select: {
      id: true,
      versionNumber: true,
    },
  })

  await broadcastReelVersionUpdated(
    userId,
    reel.id,
    buildReelVersionUpdatedPayload({
      reelId: reel.id,
      versionId: created.id,
      versionNumber: created.versionNumber,
      reelStatus: reel.status,
    }),
  )

  return {
    ok: true,
    caption,
    versionNumber: created.versionNumber,
    versionId: created.id,
  }
}
