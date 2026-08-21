import { tasks } from '@trigger.dev/sdk'
import type { PinActionTag, ReelStatus } from '@prisma/client'
import { broadcastReelStatusUpdated } from '../../lib/broadcast'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import {
  ensureUserWorkspace,
  getProjectForUser,
} from '../projects/projectService'
import { resolveMediaReadUrl } from '../uploads/mediaUploadService'

const reelInclude = {
  versions: {
    orderBy: { versionNumber: 'desc' as const },
    include: {
      pins: {
        orderBy: { createdAt: 'asc' as const },
      },
    },
  },
}

export async function listReelsForUser(
  userId: string,
  projectId?: string,
) {
  if (projectId) {
    await getProjectForUser(userId, projectId)
  }

  return prisma.reel.findMany({
    where: {
      userId,
      ...(projectId ? { projectId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      project: true,
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
      },
    },
  })
}

export async function getReelForUser(userId: string, reelId: string) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    include: reelInclude,
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  return reel
}

export async function createReelFromUpload(
  userId: string,
  rawFootageKey: string,
  projectId: string,
) {
  await ensureUserWorkspace(userId)
  await getProjectForUser(userId, projectId)

  const reel = await prisma.reel.create({
    data: {
      userId,
      projectId,
      rawFootageKey,
      status: 'processing',
    },
  })

  await tasks.trigger('generate-first-pass', { reelId: reel.id })

  return reel
}

export async function approveReel(userId: string, reelId: string) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  if (reel.status !== 'ready') {
    throw new ServiceError('FAILED_PRECONDITION', 'Reel is not ready to approve.')
  }

  return prisma.reel.update({
    where: { id: reelId },
    data: { status: 'approved' },
  })
}

export async function submitRevisionBatch(userId: string, reelId: string) {
  const reel = await getReelForUser(userId, reelId)
  const currentVersion = reel.versions[0]

  if (!currentVersion) {
    throw new ServiceError('FAILED_PRECONDITION', 'Reel has no version yet.')
  }

  const openPins = currentVersion.pins.filter((pin) => pin.status === 'open')

  if (openPins.length === 0) {
    throw new ServiceError('BAD_USER_INPUT', 'No open pins to submit.')
  }

  await prisma.pin.updateMany({
    where: {
      id: { in: openPins.map((pin) => pin.id) },
    },
    data: { status: 'in_progress' },
  })

  await prisma.reel.update({
    where: { id: reelId },
    data: { status: 'processing' },
  })

  await broadcastReelStatusUpdated(reelId, 'processing')

  await tasks.trigger('revise-from-pins', {
    reelId,
    versionId: currentVersion.id,
    pinIds: openPins.map((pin) => pin.id),
  })

  return { submittedCount: openPins.length }
}

export async function createPin(
  userId: string,
  input: {
    reelId: string
    versionId: string
    timestampStart: number
    timestampEnd?: number | null
    actionTag: PinActionTag
    note?: string | null
  },
) {
  const reel = await getReelForUser(userId, input.reelId)
  const version = reel.versions.find((entry) => entry.id === input.versionId)

  if (!version) {
    throw new ServiceError('NOT_FOUND', 'Version not found.')
  }

  if (reel.status === 'processing') {
    throw new ServiceError('FAILED_PRECONDITION', 'Reel is processing.')
  }

  return prisma.pin.create({
    data: {
      versionId: input.versionId,
      timestampStart: input.timestampStart,
      timestampEnd: input.timestampEnd ?? null,
      actionTag: input.actionTag,
      note: input.note?.trim() || null,
      status: 'open',
    },
  })
}

export async function serializeReelSummary(
  reel: Awaited<ReturnType<typeof listReelsForUser>>[number],
) {
  const latestVersion = reel.versions[0]

  return {
    id: reel.id,
    status: reel.status as ReelStatus,
    createdAt: reel.createdAt,
    projectId: reel.projectId,
    projectName: reel.project.name,
    projectIsSystem: reel.project.isSystem,
    latestVersionNumber: latestVersion?.versionNumber ?? null,
    mediaUrl: latestVersion
      ? await resolveMediaReadUrl(latestVersion.mediaKey)
      : null,
  }
}

export async function serializeReelDetail(
  reel: Awaited<ReturnType<typeof getReelForUser>>,
) {
  const versions = await Promise.all(
    reel.versions.map(async (version) => ({
      id: version.id,
      versionNumber: version.versionNumber,
      source: version.source,
      mediaUrl: await resolveMediaReadUrl(version.mediaKey),
      vidiqRefs: version.vidiqRefs,
      createdFromPinIds: version.createdFromPinIds,
      createdAt: version.createdAt,
      pins: version.pins.map((pin) => ({
        id: pin.id,
        timestampStart: pin.timestampStart,
        timestampEnd: pin.timestampEnd,
        actionTag: pin.actionTag,
        note: pin.note,
        status: pin.status,
        createdAt: pin.createdAt,
      })),
    })),
  )

  return {
    id: reel.id,
    status: reel.status,
    rawFootageKey: reel.rawFootageKey,
    createdAt: reel.createdAt,
    updatedAt: reel.updatedAt,
    versions,
    currentVersion: versions[0] ?? null,
  }
}
