import type { PinActionTag, Prisma } from '@prisma/client'

import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import {
  applyPatches,
  compositionFromSourceClips,
  execute,
  mapPin,
  normalize,
  resolve,
} from './composition'

export type ApplyMappedPinResult =
  | {
      ok: true
      status: 'mapped'
      versionNumber: number
      versionId: string
    }
  | {
      ok: true
      status: 'unmapped'
      reason: string
    }

export async function applyMappedPinRevision(
  userId: string,
  input: {
    reelId: string
    actionTag: PinActionTag
    timestampStart: number
    note?: string | null
  },
): Promise<ApplyMappedPinResult> {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: input.reelId, userId, deletedAt: null },
    include: {
      sourceClips: {
        orderBy: { sort: 'asc' },
        select: {
          id: true,
          storageKey: true,
          mimeType: true,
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
    throw new ServiceError('FAILED_PRECONDITION', 'Reel has no version yet.')
  }

  const baseComposition =
    resolve(version.composition as Parameters<typeof resolve>[0])
    ?? compositionFromSourceClips(reel.sourceClips)

  let workingComposition = normalize(baseComposition)

  const mapped = mapPin(
    workingComposition,
    input.actionTag,
    input.timestampStart,
    input.note,
  )

  if (mapped.status === 'unmappable') {
    return {
      ok: true,
      status: 'unmapped',
      reason: mapped.reason ?? 'Pin could not be mapped.',
    }
  }

  try {
    if (mapped.ops.length > 0) {
      workingComposition = execute(workingComposition, mapped.ops)
    }

    if (mapped.patches.length > 0) {
      workingComposition = applyPatches(workingComposition, mapped.patches)
    }
  } catch (error) {
    return {
      ok: true,
      status: 'unmapped',
      reason: error instanceof Error ? error.message : 'Pin could not be applied.',
    }
  }

  const created = await prisma.version.create({
    data: {
      reelId: reel.id,
      versionNumber: version.versionNumber + 1,
      source: 'revision',
      mediaKey: version.mediaKey,
      posterKey: version.posterKey,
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

  return {
    ok: true,
    status: 'mapped',
    versionNumber: created.versionNumber,
    versionId: created.id,
  }
}
