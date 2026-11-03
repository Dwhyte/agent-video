import { tasks } from '@trigger.dev/sdk'
import type { PinActionTag, Prisma, ReelStatus } from '@prisma/client'
import {
  broadcastReelRunUpdated,
  buildReelRunUpdatedPayload,
} from '../../lib/broadcast'
import { resolveMediaMimeType } from '../../lib/mediaKind'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { signatureLabelsForReels, resolveSignatureBook } from '../signature/resolveSignatureBook'
import { resolveMediaReadUrl } from '../uploads/mediaUploadService'
import { queueMissingVersionPosters, queueVersionPoster } from './reelPoster'
import { sizeBytesToNumber } from '../../lib/sizeBytes'
import { ensureUserWorkspace } from '../workspace/ensureUserWorkspace'
import { startTranscribe } from './transcribeReel'
import {
  compositionFromSourceClips,
  fixtureDocument,
  hydrateRemotionProps,
  resolve,
} from './composition'
import {
  countPendingSources,
  loadRail,
  serializeSourceClipForDetail,
} from './runEvents'

const sourceClipMediaSelect = {
  select: {
    id: true,
    storageKey: true,
    mimeType: true,
    originalFilename: true,
    sizeBytes: true,
    durationSeconds: true,
    sort: true,
    kind: true,
  },
} as const

const reelInclude = {
  versions: {
    orderBy: { versionNumber: 'desc' as const },
    include: {
      pins: {
        orderBy: { createdAt: 'asc' as const },
      },
    },
  },
  sourceClips: {
    orderBy: { sort: 'asc' as const },
  },
  runs: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: {
      id: true,
      kind: true,
      status: true,
      phase: true,
      headline: true,
      resolvedSignatureId: true,
    },
  },
}

const listReelInclude = {
  versions: {
    orderBy: { versionNumber: 'desc' as const },
    take: 1,
    select: {
      id: true,
      versionNumber: true,
      mediaKey: true,
      posterKey: true,
    },
  },
  runs: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
    select: {
      updatedAt: true,
      headline: true,
      phase: true,
      resolvedSignatureId: true,
    },
  },
  sourceClips: {
    orderBy: { sort: 'asc' as const },
    select: {
      storageKey: true,
      mimeType: true,
      sizeBytes: true,
      durationSeconds: true,
    },
  },
  _count: {
    select: { sourceClips: true },
  },
}

export async function listReelsForUser(userId: string) {
  return prisma.legacyReel.findMany({
    where: { userId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    include: listReelInclude,
  })
}

export async function listDeletedReelsForUser(userId: string) {
  return prisma.legacyReel.findMany({
    where: { userId, deletedAt: { not: null } },
    orderBy: { deletedAt: 'desc' },
    include: listReelInclude,
  })
}

export async function getReelForUser(userId: string, reelId: string) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
    include: reelInclude,
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  return reel
}

export type CreateReelSourceInput = {
  storageKey: string
  originalFilename: string
  mimeType: string
  sizeBytes: number
  durationSeconds?: number | null
}

function sourceClipKindFromMime(mimeType: string): 'talking_head' | 'broll' {
  return mimeType.startsWith('video/') ? 'talking_head' : 'broll'
}

function resolveRawFootageKey(sources: CreateReelSourceInput[]): string {
  const firstVideo = sources.find((source) => source.mimeType.startsWith('video/'))

  return firstVideo?.storageKey ?? sources[0]!.storageKey
}

export async function createReelFromUpload(
  userId: string,
  sources: CreateReelSourceInput[],
  options?: {
    name?: string | null
    prompt?: string | null
    autoRun?: boolean
    holdForUpload?: boolean
  },
) {
  if (sources.length === 0) {
    throw new ServiceError('BAD_USER_INPUT', 'At least one source file is required.')
  }

  await ensureUserWorkspace(userId)

  const rawFootageKey = resolveRawFootageKey(sources)
  const holdForUpload = options?.holdForUpload === true
  const wantRun = options?.autoRun === true
  const shouldTrigger = wantRun && !holdForUpload
  const normalizedName = options?.name?.trim() || null
  const normalizedPrompt = options?.prompt?.trim() || null
  const reelStatus = holdForUpload
    ? 'uploading'
    : shouldTrigger
      ? 'processing'
      : 'uploaded'
  const runStatus = shouldTrigger ? 'queued' : 'pending'
  const runHeadline = shouldTrigger ? 'Queued…' : 'Ready to run'

  const reel = await prisma.$transaction(async (tx) => {
    const created = await tx.legacyReel.create({
      data: {
        userId,
        rawFootageKey,
        name: normalizedName,
        tags: [],
        prompt: normalizedPrompt,
        status: reelStatus,
        sourceClips: {
          create: sources.map((source, index) => ({
            storageKey: source.storageKey,
            originalFilename: source.originalFilename,
            mimeType: source.mimeType,
            sizeBytes: BigInt(source.sizeBytes),
            kind: sourceClipKindFromMime(source.mimeType),
            durationSeconds: source.durationSeconds ?? null,
            sort: index,
            ingestState: holdForUpload ? 'queued' : 'stored',
            bytesReceived: holdForUpload ? BigInt(0) : BigInt(source.sizeBytes),
          })),
        },
      },
      include: {
        sourceClips: {
          orderBy: { sort: 'asc' },
        },
      },
    })

    const composition = compositionFromSourceClips(created.sourceClips)

    await tx.version.create({
      data: {
        reelId: created.id,
        versionNumber: 1,
        source: 'upload',
        mediaKey: rawFootageKey,
        composition: composition as unknown as Prisma.InputJsonValue,
      },
    })

    await tx.run.create({
      data: {
        reelId: created.id,
        kind: 'initial_generate',
        status: runStatus,
        phase: 'ingest',
        headline: runHeadline,
      },
    })

    return created
  })

  const createdVersion = await prisma.version.findFirst({
    where: { reelId: reel.id },
    orderBy: { versionNumber: 'desc' },
    select: { id: true },
  })

  if (createdVersion && !holdForUpload) {
    await queueVersionPoster(createdVersion.id)
  }

  const run = await prisma.run.findFirst({
    where: { reelId: reel.id },
    orderBy: { createdAt: 'desc' },
  })

  if (shouldTrigger && run) {
    await broadcastReelRunUpdated(
      userId,
      reel.id,
      buildReelRunUpdatedPayload({
        run,
        userId,
        reelStatus: 'processing',
      }),
    )

    await tasks.trigger(
      'start-ingest',
      { reelId: reel.id, runId: run.id },
      { idempotencyKey: `start-ingest:${reel.id}:${run.id}` },
    )
  }

  return reel
}

export async function startFirstPass(userId: string, reelId: string) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
    include: {
      runs: {
        orderBy: { createdAt: 'desc' },
        take: 1,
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

  if (reel.status === 'uploading') {
    throw new ServiceError('FAILED_PRECONDITION', 'This reel is still uploading.')
  }

  if (reel.status === 'processing') {
    throw new ServiceError('FAILED_PRECONDITION', 'This reel is already running.')
  }

  let runId: string

  if (reel.status === 'uploaded') {
    const pending = reel.runs[0]

    if (!pending || pending.status !== 'pending') {
      throw new ServiceError(
        'FAILED_PRECONDITION',
        'No pending run found for this reel.',
      )
    }

    runId = pending.id
  } else {
    const created = await prisma.run.create({
      data: {
        reelId: reel.id,
        kind: 'initial_generate',
        status: 'pending',
        phase: 'ingest',
        headline: 'Queued…',
        versionBeforeId: reel.versions[0]?.id ?? null,
      },
    })

    runId = created.id
  }

  await prisma.legacyReel.update({
    where: { id: reelId },
    data: { status: 'processing' },
  })

  const updatedRun = await prisma.run.update({
    where: { id: runId },
    data: {
      status: 'queued',
      phase: 'ingest',
      headline: 'Queued…',
    },
  })

  await broadcastReelRunUpdated(
    userId,
    reel.id,
    buildReelRunUpdatedPayload({
      run: updatedRun,
      userId,
      reelStatus: 'processing',
    }),
  )

  await tasks.trigger(
    'start-ingest',
    { reelId: reel.id, runId: updatedRun.id },
    { idempotencyKey: `start-ingest:${reel.id}:${updatedRun.id}` },
  )

  return { id: reel.id, status: 'processing' as const }
}

export async function completeSourceUpload(
  userId: string,
  reelId: string,
  options?: { startRun?: boolean },
) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  if (reel.status !== 'uploading') {
    throw new ServiceError('FAILED_PRECONDITION', 'This reel is not uploading.')
  }

  await prisma.legacyReel.update({
    where: { id: reelId },
    data: { status: 'uploaded' },
  })

  const clips = await prisma.sourceClip.findMany({
    where: { reelId },
    orderBy: { sort: 'asc' },
  })

  for (const clip of clips) {
    await prisma.sourceClip.update({
      where: { id: clip.id },
      data: {
        ingestState: 'stored',
        bytesReceived: clip.sizeBytes,
      },
    })
  }

  const uploadedVersion = await prisma.version.findFirst({
    where: { reelId },
    orderBy: { versionNumber: 'desc' },
    select: { id: true },
  })

  if (uploadedVersion) {
    await queueVersionPoster(uploadedVersion.id)
  }

  if (options?.startRun) {
    return startFirstPass(userId, reelId)
  }

  try {
    await startTranscribe(userId, reelId)
  } catch (error) {
    if (
      !(error instanceof ServiceError && error.code === 'FAILED_PRECONDITION')
    ) {
      throw error
    }
  }

  return { id: reel.id, status: 'uploaded' as const }
}

export async function failSourceUpload(userId: string, reelId: string) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  if (reel.status !== 'uploading') {
    return { id: reel.id, status: reel.status }
  }

  await prisma.legacyReel.update({
    where: { id: reelId },
    data: { status: 'failed' },
  })

  return { id: reel.id, status: 'failed' as const }
}

export async function approveReel(userId: string, reelId: string) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
    include: {
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
      },
    },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  if (reel.status !== 'ready') {
    throw new ServiceError('FAILED_PRECONDITION', 'Reel is not ready to approve.')
  }

  const currentVersion = reel.versions[0]

  if (!currentVersion) {
    throw new ServiceError('FAILED_PRECONDITION', 'Reel has no version yet.')
  }

  await prisma.legacyReel.update({
    where: { id: reelId },
    data: { status: 'processing' },
  })

  await tasks.trigger('render-reel-version', {
    versionId: currentVersion.id,
  })

  return { id: reel.id, status: 'processing' as const }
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

  await prisma.legacyReel.update({
    where: { id: reelId },
    data: { status: 'processing' },
  })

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

export async function softDeleteReel(userId: string, reelId: string) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  await prisma.legacyReel.update({
    where: { id: reelId },
    data: { deletedAt: new Date() },
  })

  return { id: reelId }
}

export async function restoreReel(userId: string, reelId: string) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: { not: null } },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  await prisma.legacyReel.update({
    where: { id: reelId },
    data: { deletedAt: null },
  })

  return { id: reelId }
}

export async function forceDeleteReel(userId: string, reelId: string) {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: { not: null } },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }

  await prisma.legacyReel.delete({
    where: { id: reelId },
  })

  return { id: reelId }
}

export async function serializeReelSummary(
  reel: Awaited<ReturnType<typeof listReelsForUser>>[number],
  signatureLabel: string | null,
) {
  const latestVersion = reel.versions[0]
  const latestRun = reel.runs[0]
  const sourceBytesTotal = reel.sourceClips.reduce(
    (sum, clip) => sum + sizeBytesToNumber(clip.sizeBytes),
    0,
  )
  const durationSeconds = reel.sourceClips.reduce(
    (sum, clip) => sum + (clip.durationSeconds ?? 0),
    0,
  )

  return {
    id: reel.id,
    name: reel.name,
    status: reel.status as ReelStatus,
    tags: reel.tags,
    createdAt: reel.createdAt.toISOString(),
    updatedAt: (latestRun?.updatedAt ?? reel.updatedAt).toISOString(),
    latestVersionNumber: latestVersion?.versionNumber ?? null,
    mediaUrl: latestVersion
      ? await resolveMediaReadUrl(latestVersion.mediaKey)
      : null,
    mediaMimeType: resolveMediaMimeType(
      latestVersion?.mediaKey ?? reel.rawFootageKey,
      reel.sourceClips,
    ),
    posterUrl: latestVersion?.posterKey
      ? await resolveMediaReadUrl(latestVersion.posterKey)
      : null,
    agentHeadline: latestRun?.headline ?? null,
    signatureLabel,
    sourceCount: reel._count.sourceClips,
    sourceBytesTotal,
    durationSeconds: durationSeconds > 0 ? durationSeconds : null,
    runPhase: latestRun?.phase ?? null,
    ...(reel.deletedAt
      ? { deletedAt: reel.deletedAt.toISOString() }
      : {}),
  }
}

export async function serializeReelSummaries(
  reels: Awaited<ReturnType<typeof listReelsForUser>>,
) {
  const labels = await signatureLabelsForReels(
    reels.map((reel) => ({
      id: reel.id,
      userId: reel.userId,
      status: reel.status,
      latestRun: reel.runs[0] ?? null,
    })),
  )

  for (const reel of reels) {
    const latestVersion = reel.versions[0]

    if (latestVersion) {
      queueMissingVersionPosters([latestVersion], reel.sourceClips)
    }
  }

  return Promise.all(
    reels.map((reel) =>
      serializeReelSummary(reel, labels.get(reel.id) ?? null),
    ),
  )
}

export async function serializeReelDetail(
  reel: Awaited<ReturnType<typeof getReelForUser>>,
) {
  const sourceBytesTotal = reel.sourceClips.reduce(
    (sum, clip) => sum + sizeBytesToNumber(clip.sizeBytes),
    0,
  )

  const sourceClips = await Promise.all(
    reel.sourceClips.map((clip) => serializeSourceClipForDetail(clip)),
  )

  const [runEvents, rail, signatureResolved] = await Promise.all([
    prisma.runEvent.findMany({
      where: { reelId: reel.id },
      orderBy: { occurredAt: 'asc' },
    }),
    loadRail(reel.id),
    resolveSignatureBook(reel),
  ])

  const pendingSources = countPendingSources(reel.sourceClips)

  const signatureLabel =
    reel.runs[0]?.resolvedSignatureId == null
    && (reel.status === 'processing' || reel.status === 'uploading')
      ? null
      : signatureResolved.label

  const versions = await Promise.all(
    reel.versions.map(async (version) => {
      const compositionDocument =
        resolve(version.composition as Parameters<typeof resolve>[0])
        ?? (reel.sourceClips.length > 0
          ? compositionFromSourceClips(reel.sourceClips)
          : fixtureDocument())

      const remotionInputProps = await hydrateRemotionProps(
        compositionDocument,
        reel.sourceClips.map((clip) => ({
          id: clip.id,
          storageKey: clip.storageKey,
        })),
        resolveMediaReadUrl,
        process.env.REMOTION_FALLBACK_VIDEO_URL ?? null,
      )

      return {
        id: version.id,
        versionNumber: version.versionNumber,
        source: version.source,
        mediaUrl: await resolveMediaReadUrl(version.mediaKey),
        mediaMimeType: resolveMediaMimeType(version.mediaKey, reel.sourceClips),
        composition: version.composition,
        remotionInputProps,
        renderStale: version.renderStale,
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
      }
    }),
  )

  return {
    id: reel.id,
    name: reel.name,
    status: reel.status,
    rawFootageKey: reel.rawFootageKey,
    prompt: reel.prompt,
    createdAt: reel.createdAt,
    updatedAt: reel.updatedAt,
    sourceBytesTotal,
    sourceClips,
    pendingSources,
    runEvents: runEvents.map((event) => ({
      id: event.id,
      runId: event.runId,
      kind: event.kind,
      body: event.body,
      why: event.why,
      author: event.author,
      pending: event.pending,
      clipId: event.sourceClipId,
      versionId: event.versionId,
      occurredAt: event.occurredAt.toISOString(),
    })),
    rail,
    signatureLabel,
    versions,
    currentVersion: versions[0] ?? null,
    latestRun: reel.runs[0]
      ? {
          id: reel.runs[0].id,
          kind: reel.runs[0].kind,
          status: reel.runs[0].status,
          phase: reel.runs[0].phase,
          headline: reel.runs[0].headline,
        }
      : null,
  }
}
