import { tasks, idempotencyKeys } from '@trigger.dev/sdk'
import { publishTakeUpdated } from '../review/takeUpdates'
import type { ReelKeyword, ReelStatus, TakeProxyStatus, TakeRole } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { slugifySegment, slugifyTitle } from '../../lib/slugify'
import { sizeBytesToNumber } from '../../lib/sizeBytes'
import { buildAgentvideoHandoff } from '../mcp/agentTakeHandoff'
import { reviewHandoffPrompt } from '../review/projectService'
import {
  assertPositiveSize,
  assertRenderContentType,
  assertRenderFilename,
  planRenderUpload,
  refuseMissingRenderObject,
  RENDER_CONTENT_TYPE,
  renderExpiresInMinutes,
} from '../mcp/renderUploadPlan'
import { READ_URL_TTL_MINUTES } from '../mcp/mcpIdentity'
import {
  completeMultipartUpload,
  createMultipartUpload,
  deleteUploadObject,
  isR2Configured,
  isSafeUploadStorageKey,
  resolveMediaReadUrl,
  signObjectDownloadUrl,
  signUploadRequest,
  uploadObjectExists,
  type PresignableUploadRequest,
} from '../uploads/mediaUploadService'

export const INBOX_PROJECT_SLUG = 'inbox'
const INBOX_PROJECT_NAME = 'Inbox'

function extensionFromFilename(filename: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(filename)

  return match?.[1]?.toLowerCase() ?? 'bin'
}

export function studioRawKey(
  projectSlug: string,
  reelSlug: string,
  takeId: string,
  filename: string,
): string {
  return `projects/${projectSlug}/reels/${reelSlug}/raw/${takeId}.${extensionFromFilename(filename)}`
}

export function studioProxyKey(
  projectSlug: string,
  reelSlug: string,
  takeId: string,
): string {
  return `projects/${projectSlug}/reels/${reelSlug}/proxy/${takeId}.mp4`
}

async function uniqueProjectSlug(userId: string, base: string): Promise<string> {
  let candidate = slugifySegment(base)
  let n = 2

  while (
    await prisma.project.findUnique({
      where: { userId_slug: { userId, slug: candidate } },
    })
  ) {
    candidate = `${slugifySegment(base)}-${n}`
    n += 1
  }

  return candidate
}

async function uniqueReelSlug(projectId: string, base: string): Promise<string> {
  let candidate = slugifyTitle(base)
  let n = 2

  while (
    await prisma.reel.findUnique({
      where: { projectId_slug: { projectId, slug: candidate } },
    })
  ) {
    candidate = `${slugifyTitle(base)}-${n}`
    n += 1
  }

  return candidate
}

async function nextGeneratedReelSlug(projectId: string): Promise<string> {
  const count = await prisma.reel.count({ where: { projectId } })

  let candidate = `reel-${count + 1}`
  let n = count + 1

  while (
    await prisma.reel.findUnique({
      where: { projectId_slug: { projectId, slug: candidate } },
    })
  ) {
    n += 1
    candidate = `reel-${n}`
  }

  return candidate
}

export async function ensureInboxProject(userId: string) {
  const existing = await prisma.project.findUnique({
    where: { userId_slug: { userId, slug: INBOX_PROJECT_SLUG } },
  })

  if (existing?.deletedAt) {
    return prisma.project.update({ where: { id: existing.id }, data: { deletedAt: null } })
  }

  if (existing) {
    return existing
  }

  return prisma.project.create({
    data: {
      userId,
      slug: INBOX_PROJECT_SLUG,
      name: INBOX_PROJECT_NAME,
    },
  })
}

async function getProjectForUser(userId: string, projectSlug: string) {
  const project = await prisma.project.findUnique({
    where: { userId_slug: { userId, slug: projectSlug } },
  })

  if (!project || project.deletedAt) {
    throw new ServiceError('NOT_FOUND', `Project "${projectSlug}" was not found.`)
  }

  return project
}

async function getReelForUser(
  userId: string,
  projectSlug: string,
  reelSlug: string,
) {
  const project = await getProjectForUser(userId, projectSlug)
  const reel = await prisma.reel.findUnique({
    where: { projectId_slug: { projectId: project.id, slug: reelSlug } },
    include: { project: true, takes: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } } },
  })

  if (!reel || reel.deletedAt || reel.project.userId !== userId) {
    throw new ServiceError('NOT_FOUND', `Reel "${reelSlug}" was not found.`)
  }

  return reel
}

async function getTakeForUser(userId: string, takeId: string) {
  const take = await prisma.take.findUnique({
    where: { id: takeId },
    include: {
      reel: {
        include: { project: true },
      },
    },
  })

  if (!take || take.deletedAt || take.reel.deletedAt || take.reel.project.userId !== userId) {
    throw new ServiceError('NOT_FOUND', 'Take was not found.')
  }

  return take
}

export type SerializedTake = {
  id: string
  filename: string
  mediaType: string
  sizeBytes: number
  originalR2Key: string
  proxyR2Key: string | null
  proxyStatus: TakeProxyStatus
  durationSeconds: number | null
  width: number | null
  height: number | null
  encodeError: string | null
  createdAt: Date
}

export function serializeTake(take: {
  id: string
  filename: string
  mediaType: string
  sizeBytes: bigint
  originalR2Key: string
  proxyR2Key: string | null
  proxyStatus: TakeProxyStatus
  durationSeconds: number | null
  width: number | null
  height: number | null
  encodeError: string | null
  createdAt: Date
}): SerializedTake {
  return {
    id: take.id,
    filename: take.filename,
    mediaType: take.mediaType,
    sizeBytes: sizeBytesToNumber(take.sizeBytes),
    originalR2Key: take.originalR2Key,
    proxyR2Key: take.proxyR2Key,
    proxyStatus: take.proxyStatus,
    durationSeconds: take.durationSeconds,
    width: take.width,
    height: take.height,
    encodeError: take.encodeError,
    createdAt: take.createdAt,
  }
}

export type SerializedStudioReel = {
  id: string
  projectSlug: string
  slug: string
  name: string | null
  keyword: ReelKeyword | null
  status: ReelStatus
  scheduledFor: Date | null
  takes: SerializedTake[]
  createdAt: Date
  updatedAt: Date
}

export function serializeStudioReel(reel: {
  id: string
  slug: string
  name: string | null
  keyword: ReelKeyword | null
  status: ReelStatus
  scheduledFor: Date | null
  createdAt: Date
  updatedAt: Date
  project: { slug: string }
  takes: Array<Parameters<typeof serializeTake>[0]>
}): SerializedStudioReel {
  return {
    id: reel.id,
    projectSlug: reel.project.slug,
    slug: reel.slug,
    name: reel.name,
    keyword: reel.keyword,
    status: reel.status,
    scheduledFor: reel.scheduledFor,
    takes: reel.takes.map(serializeTake),
    createdAt: reel.createdAt,
    updatedAt: reel.updatedAt,
  }
}

function coverStorageKey(take: {
  posterR2Key: string | null
  originalR2Key: string
  mediaType: string
  deletedAt: Date | null
} | null): string | null {
  if (!take || take.deletedAt !== null) {
    return null
  }

  if (take.posterR2Key) {
    return take.posterR2Key
  }

  return take.mediaType.startsWith('image/') ? take.originalR2Key : null
}

type VersionCoverTake = {
  id: string
  role: TakeRole
  mediaType: string
  posterR2Key: string | null
  originalR2Key: string
  deletedAt: Date | null
  createdAt: Date
  proxyStatus: TakeProxyStatus
}

// Same take as review versions[0]: newest render, otherwise the original footage.
function currentVersionTake(takes: VersionCoverTake[], reelTakeId: string | null): VersionCoverTake | null {
  const ordered = takes
    .filter((take) => take.deletedAt === null && take.proxyStatus !== 'uploading')
    .sort((left, right) => {
      const byTime = left.createdAt.getTime() - right.createdAt.getTime()

      if (byTime !== 0) {
        return byTime
      }

      if (left.id < right.id) {
        return -1
      }

      if (left.id > right.id) {
        return 1
      }

      return 0
    })
  const footage = ordered.filter((take) => take.role === 'footage' && take.mediaType.startsWith('video/'))
  const original = footage.find((take) => take.id === reelTakeId) ?? footage[0] ?? null
  const latestRender = ordered.filter((take) => take.role === 'render').at(-1)

  return latestRender ?? original
}

function assetKind(mediaType: string): 'video' | 'image' | 'audio' | 'file' {
  if (mediaType.startsWith('video/')) {
    return 'video'
  }

  if (mediaType.startsWith('image/')) {
    return 'image'
  }

  if (mediaType.startsWith('audio/')) {
    return 'audio'
  }

  return 'file'
}

export async function listProjects(userId: string) {
  const projects = await prisma.project.findMany({
    where: { userId, deletedAt: null },
    orderBy: { updatedAt: 'desc' },
    include: {
      agentConnection: { select: { name: true, kind: true, revokedAt: true } },
      reviewBatches: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          agentName: true,
          agentKind: true,
          deliveryMode: true,
          resultTakeId: true,
          summary: true,
          updatedAt: true,
          checks: { select: { status: true, reviewStep: true, disputedAt: true } },
        },
      },
      reels: {
        where: { deletedAt: null },
        select: {
          takes: {
            where: { deletedAt: null, proxyStatus: { not: 'uploading' } },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            select: {
              id: true,
              role: true,
              mediaType: true,
              posterR2Key: true,
              originalR2Key: true,
              deletedAt: true,
              createdAt: true,
              proxyStatus: true,
            },
          },
        },
      },
    },
  })

  // Notes written but not sent yet: the same rule the Player uses for its queue.
  const openNotes = projects.length === 0
    ? []
    : await prisma.check.findMany({
        where: {
          userId,
          status: 'open',
          reviewBatchId: null,
          take: { deletedAt: null, reel: { deletedAt: null, projectId: { in: projects.map(project => project.id) } } },
        },
        orderBy: [{ timeSeconds: 'asc' }, { createdAt: 'asc' }],
        select: { takeId: true, timeSeconds: true, body: true, take: { select: { reel: { select: { projectId: true } } } } },
      })

  return Promise.all(
    projects.map(async ({ reels, reviewBatches, agentConnection, ...project }) => {
      const takes = reels.flatMap((reel) => reel.takes)
      const coverKey = coverStorageKey(currentVersionTake(takes, project.reelTakeId))
      const renders = takes.filter((take) => take.role === 'render')
      const notes = openNotes.filter((note) => note.take.reel.projectId === project.id)
      const batch = reviewBatches[0] ?? null
      const stage = !batch
        ? null
        : batch.status === 'delivered' ? 'ready' as const
          : batch.status === 'failed' ? 'failed' as const
            : batch.status === 'working' ? 'working' as const
              : 'waiting' as const
      const finished = batch?.checks.filter((check) => check.status === 'replied' || check.reviewStep === 'missed').length ?? 0
      const fixed = batch?.checks.filter((check) => check.status === 'replied' && !check.disputedAt).length ?? 0
      const resultIndex = batch?.resultTakeId ? renders.findIndex((take) => take.id === batch.resultTakeId) : -1

      return {
        ...project,
        coverUrl: coverKey ? await resolveMediaReadUrl(coverKey) : null,
        // Same numbering as review versions: the nth agent render is Vn; the original has none.
        versionLabel: renders.length > 0 ? `V${renders.length}` : null,
        agent: agentConnection && !agentConnection.revokedAt ? { name: agentConnection.name, kind: agentConnection.kind } : null,
        unsent: {
          count: notes.length,
          takeIds: [...new Set(notes.map((note) => note.takeId))],
          first: notes[0] ? { timeSeconds: notes[0].timeSeconds, body: notes[0].body } : null,
        },
        round: batch && stage
          ? {
              id: batch.id,
              stage,
              agentName: batch.agentName,
              agentKind: batch.agentKind,
              pushed: batch.deliveryMode === 'webhook',
              notesTotal: batch.checks.length,
              notesFinished: finished,
              notesFixed: fixed,
              summary: batch.summary,
              resultTakeId: batch.resultTakeId,
              resultLabel: resultIndex >= 0 ? `V${resultIndex + 1}` : null,
              handoffPrompt: batch.deliveryMode === 'mcp' && (batch.status === 'queued' || batch.status === 'working') ? reviewHandoffPrompt(batch.id) : null,
              updatedAt: batch.updatedAt,
            }
          : null,
      }
    }),
  )
}

export async function getProject(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId, deletedAt: null },
    include: {
      reels: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'asc' },
        include: {
          takes: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              filename: true,
              role: true,
              mediaType: true,
              posterR2Key: true,
              originalR2Key: true,
              durationSeconds: true,
              deletedAt: true,
              createdAt: true,
              proxyStatus: true,
            },
          },
        },
      },
    },
  })

  if (!project) {
    throw new ServiceError('NOT_FOUND', 'Project was not found.')
  }

  const brief = project.reels
    .map((reel) => reel.prompt?.trim() ?? '')
    .find((prompt) => prompt !== '') ?? null
  const coverKey = coverStorageKey(currentVersionTake(project.reels.flatMap((reel) => reel.takes), project.reelTakeId))
  const takes = project.reels.flatMap((reel) => reel.takes)

  return {
    id: project.id,
    slug: project.slug,
    name: project.name,
    brief,
    updatedAt: project.updatedAt,
    coverUrl: coverKey ? await resolveMediaReadUrl(coverKey) : null,
    assets: await Promise.all(takes.map(async (take) => {
      const assetCoverKey = coverStorageKey(take)

      return {
        id: take.id,
        filename: take.filename,
        kind: assetKind(take.mediaType),
        durationSeconds: take.durationSeconds,
        createdAt: take.createdAt,
        coverUrl: assetCoverKey ? await resolveMediaReadUrl(assetCoverKey) : null,
      }
    })),
  }
}

export async function createProject(
  userId: string,
  input: { name: string; slug?: string },
) {
  const slug = input.slug
    ? await uniqueProjectSlug(userId, input.slug)
    : await uniqueProjectSlug(userId, input.name)

  return prisma.project.create({
    data: {
      userId,
      slug,
      name: input.name.trim(),
    },
  })
}

export async function createLibraryReel(
  userId: string,
  input: {
    name: string
    brief?: string | null
    filename: string
    agentConnectionId?: string | null
  },
) {
  const name = input.name.trim()

  if (name === '') {
    throw new ServiceError('BAD_REQUEST', 'Project name is required.')
  }

  const agentConnectionId = input.agentConnectionId ?? null

  if (agentConnectionId) {
    const connection = await prisma.mcpToken.findFirst({
      where: {
        id: agentConnectionId,
        userId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    })

    if (!connection) {
      throw new ServiceError('NOT_FOUND', 'Active connection was not found.')
    }
  }

  const brief = input.brief?.trim() ?? ''
  const projectSlug = await uniqueProjectSlug(userId, name)
  const reelSlug = slugifyTitle(name !== '' ? name : input.filename)

  return prisma.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        userId,
        slug: projectSlug,
        name,
        agentConnectionId,
      },
    })

    const reel = await tx.reel.create({
      data: {
        projectId: project.id,
        slug: reelSlug,
        name,
        status: 'draft',
        prompt: brief !== '' ? brief : null,
      },
    })

    return {
      projectId: project.id,
      projectSlug: project.slug,
      reelId: reel.id,
      reelSlug: reel.slug,
    }
  })
}

export async function listReels(
  userId: string,
  projectSlug: string,
  keyword?: ReelKeyword,
) {
  const project =
    projectSlug === INBOX_PROJECT_SLUG
      ? await ensureInboxProject(userId)
      : await getProjectForUser(userId, projectSlug)

  const reels = await prisma.reel.findMany({
    where: {
      projectId: project.id,
      deletedAt: null,
      ...(keyword ? { keyword } : {}),
    },
    include: {
      project: true,
      takes: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } },
    },
    orderBy: [{ scheduledFor: 'asc' }, { createdAt: 'desc' }],
  })

  return reels.map(serializeStudioReel)
}

export async function createReel(
  userId: string,
  input: { projectSlug?: string; name?: string | null },
) {
  const projectSlug = input.projectSlug?.trim() || INBOX_PROJECT_SLUG
  const project =
    projectSlug === INBOX_PROJECT_SLUG
      ? await ensureInboxProject(userId)
      : await getProjectForUser(userId, projectSlug)

  const trimmedName = input.name?.trim() || null
  const slug = trimmedName
    ? await uniqueReelSlug(project.id, trimmedName)
    : await nextGeneratedReelSlug(project.id)

  const reel = await prisma.reel.create({
    data: {
      projectId: project.id,
      slug,
      name: trimmedName,
    },
    include: {
      project: true,
      takes: true,
    },
  })

  await prisma.project.update({
    where: { id: project.id },
    data: { updatedAt: new Date() },
  })

  return serializeStudioReel(reel)
}

export async function beginRawUpload(
  userId: string,
  input: {
    projectSlug: string
    reelSlug: string
    filename: string
    mediaType: string
    sizeBytes: number
  },
) {
  if (input.sizeBytes <= 0) {
    throw new ServiceError('BAD_USER_INPUT', 'File size must be positive.')
  }

  const reel = await getReelForUser(userId, input.projectSlug, input.reelSlug)
  const take = await prisma.take.create({
    data: {
      reelId: reel.id,
      filename: input.filename,
      mediaType: input.mediaType,
      sizeBytes: BigInt(input.sizeBytes),
      originalR2Key: '',
      proxyR2Key: studioProxyKey(reel.project.slug, reel.slug, 'pending'),
      proxyStatus: 'uploading',
    },
  })

  const originalR2Key = studioRawKey(
    reel.project.slug,
    reel.slug,
    take.id,
    input.filename,
  )
  const proxyR2Key = studioProxyKey(reel.project.slug, reel.slug, take.id)

  const updated = await prisma.take.update({
    where: { id: take.id },
    data: { originalR2Key, proxyR2Key },
  })

  return {
    takeId: updated.id,
    storageKey: updated.originalR2Key,
    proxyR2Key: updated.proxyR2Key,
  }
}

async function queueCreateShadow(takeId: string) {
  const take = await prisma.take.findUniqueOrThrow({ where: { id: takeId } })
  const key = await idempotencyKeys.create(`shadow-${takeId}-${take.shadowAttempt}`, { scope: 'global' })
  await tasks.trigger('create-shadow', { takeId, shadowAttempt: take.shadowAttempt }, { idempotencyKey: key })
}

export async function completeRawUpload(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  if (take.proxyStatus !== 'uploading') {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'This take is not waiting for upload completion.',
    )
  }

  if (!await uploadObjectExists(take.originalR2Key)) throw new ServiceError('FAILED_PRECONDITION', 'Uploaded file was not found in storage.')

  const isVideo = take.mediaType.startsWith('video/')

  if (isVideo) {
    const updated = await prisma.take.update({
      where: { id: take.id },
      data: { proxyStatus: 'pending', encodeError: null },
    })

    await publishTakeUpdated(updated.id)
    await queueCreateShadow(updated.id)

    return serializeTake(updated)
  }

  const updated = await prisma.take.update({
    where: { id: take.id },
    data: { proxyStatus: 'skipped', encodeError: null },
  })

  await publishTakeUpdated(updated.id)
  return serializeTake(updated)
}

export async function abortRawUpload(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  if (take.proxyStatus !== 'uploading') {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'Only in-progress uploads can be aborted.',
    )
  }

  if (isSafeUploadStorageKey(take.originalR2Key)) {
    await deleteUploadObject(take.originalR2Key)
  }

  await prisma.take.delete({ where: { id: take.id } })

  return { aborted: true as const }
}

export async function presignRawUploadPartForTake(
  userId: string,
  takeId: string,
  request: PresignableUploadRequest,
  contentType?: string,
) {
  const take = await getTakeForUser(userId, takeId)

  if (take.proxyStatus !== 'uploading') {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'This take is not accepting upload parts.',
    )
  }

  if (request.key !== take.originalR2Key) {
    throw new ServiceError('FORBIDDEN', 'Storage key does not match this take.')
  }

  return signUploadRequest(request, contentType)
}

export async function getMediaUrl(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  if (take.proxyStatus === 'ready' && take.proxyR2Key) {
    return {
      url: await resolveMediaReadUrl(take.proxyR2Key),
      kind: 'proxy' as const,
    }
  }

  if (
    take.proxyStatus === 'skipped'
    && take.mediaType.startsWith('image/')
    && take.originalR2Key !== ''
  ) {
    return {
      url: await resolveMediaReadUrl(take.originalR2Key),
      kind: 'original' as const,
    }
  }

  throw new ServiceError(
    'FAILED_PRECONDITION',
    `Media is not available while status is "${take.proxyStatus}".`,
  )
}

export async function getOriginalUrl(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  if (take.proxyStatus === 'uploading') {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'Original is not ready until upload completes.',
    )
  }

  if (take.originalR2Key === '') {
    throw new ServiceError('FAILED_PRECONDITION', 'Original file is missing.')
  }

  return {
    url: await resolveMediaReadUrl(take.originalR2Key),
    kind: 'original' as const,
    takeId: take.id,
  }
}

const EXTENSIONS: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'video/x-matroska': 'mkv',
}

/** "Test Edits V2.mp4": the caller's name (or the stored filename) plus the file's real extension. */
export function downloadFilename(take: { filename: string; mediaType: string }, name?: string): string {
  const stored = take.filename.trim()
  const dot = stored.lastIndexOf('.')
  const extension = (dot > 0 ? stored.slice(dot + 1) : EXTENSIONS[take.mediaType] ?? 'mp4').toLowerCase()
  const base = (name?.trim() || (dot > 0 ? stored.slice(0, dot) : stored) || 'video')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)

  return `${base || 'video'}.${extension}`
}

/** Signed URL that saves the original file to disk (Content-Disposition: attachment). */
export async function getDownloadUrl(userId: string, takeId: string, name?: string) {
  const take = await getTakeForUser(userId, takeId)

  if (take.proxyStatus === 'uploading') {
    throw new ServiceError('FAILED_PRECONDITION', 'This video is still uploading.')
  }

  if (take.originalR2Key === '') {
    throw new ServiceError('FAILED_PRECONDITION', 'Original file is missing.')
  }

  const filename = downloadFilename(take, name)

  return { url: await signObjectDownloadUrl(take.originalR2Key, filename), filename }
}

export async function retryShadow(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  if (!take.mediaType.startsWith('video/')) {
    throw new ServiceError('BAD_USER_INPUT', 'Shadow encode applies to video only.')
  }

  if (!['failed', 'pending'].includes(take.proxyStatus)) {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'This take is not eligible for shadow retry.',
    )
  }

  const updated = await prisma.take.update({
    where: { id: take.id, shadowAttempt: take.shadowAttempt, proxyStatus: { in: ['failed', 'pending'] } },
    data: {
      proxyStatus: 'pending',
      shadowAttempt: { increment: 1 },
      encodeError: null,
    },
  })

  await publishTakeUpdated(updated.id)
  await queueCreateShadow(updated.id)

  return serializeTake(updated)
}

function iso(value: Date): string {
  return value.toISOString()
}

export function sprintReelFilter(userId: string) {
  return {
    slug: { not: '' as const },
    project: { userId },
    deletedAt: null,
  }
}

export async function listSprintReels(userId: string) {
  const reels = await prisma.reel.findMany({
    where: sprintReelFilter(userId),
    include: {
      takes: { where: { deletedAt: null } },
    },
    orderBy: { updatedAt: 'desc' },
  })

  return reels.map((reel) => ({
    id: reel.id,
    slug: reel.slug,
    keyword: reel.keyword,
    status: reel.status,
    scheduledFor: reel.scheduledFor ? reel.scheduledFor.toISOString().slice(0, 10) : null,
    takeCount: reel.takes.length,
    pendingShadowCount: reel.takes.filter((take) =>
      take.proxyStatus === 'pending' || take.proxyStatus === 'processing' || take.proxyStatus === 'uploading',
    ).length,
    createdAt: iso(reel.createdAt),
    updatedAt: iso(reel.updatedAt),
  }))
}

export async function listTakesForReel(userId: string, reelId: string) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, deletedAt: null, project: { userId } },
    include: { takes: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } } },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel was not found.')
  }

  return {
    reel_id: reel.id,
    takes: reel.takes.map((take) => ({
      id: take.id,
      reelId: reel.id,
      filename: take.filename,
      mediaType: take.mediaType,
      proxyStatus: take.proxyStatus,
      duration: take.durationSeconds,
      width: take.width,
      height: take.height,
      fileSize: sizeBytesToNumber(take.sizeBytes),
      encodeError: take.encodeError,
      shadowAttempt: take.shadowAttempt,
      createdAt: iso(take.createdAt),
    })),
  }
}

async function getReelByIdForUser(userId: string, reelId: string) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, deletedAt: null, project: { userId } },
    include: { project: true },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel was not found.')
  }

  return reel
}

export function takeDeepLink(siteUrl: string, takeId: string, workspaceSlug?: string | null): string {
  const root = siteUrl.replace(/\/$/, '')
  const path = workspaceSlug ? `/${workspaceSlug}/takes/${takeId}` : `/takes/${takeId}`
  return `${root}${path}`
}

async function signRenderPut(storageKey: string, uploadId?: string, partNumber?: number) {
  if (!isR2Configured()) {
    const params = new URLSearchParams({ storageKey })

    if (uploadId) {
      params.set('uploadId', uploadId)
    }

    if (partNumber) {
      params.set('partNumber', String(partNumber))
    }

    return { url: `/api/uploads/direct?${params.toString()}` }
  }

  if (uploadId && partNumber) {
    return signUploadRequest({ method: 'PUT', key: storageKey, uploadId, partNumber })
  }

  return signUploadRequest({ method: 'PUT', key: storageKey }, RENDER_CONTENT_TYPE)
}

export async function beginRenderUpload(
  userId: string,
  input: {
    reelId: string
    filename: string
    contentType: string
    sizeBytes: number
  },
) {
  assertRenderFilename(input.filename)
  assertRenderContentType(input.contentType)
  assertPositiveSize(input.sizeBytes)

  const reel = await getReelByIdForUser(userId, input.reelId)
  const slot = await beginRawUpload(userId, {
    projectSlug: reel.project.slug,
    reelSlug: reel.slug,
    filename: input.filename,
    mediaType: RENDER_CONTENT_TYPE,
    sizeBytes: input.sizeBytes,
  })

  await prisma.take.update({
    where: { id: slot.takeId },
    data: { role: 'render' },
  })

  const plan = planRenderUpload(input.sizeBytes)
  const upload = plan.method === 'single'
    ? {
        method: 'single' as const,
        url: (await signRenderPut(slot.storageKey)).url,
        headers: { 'Content-Type': RENDER_CONTENT_TYPE },
      }
    : await (async () => {
        const uploadId = await createMultipartUpload(slot.storageKey, RENDER_CONTENT_TYPE)
        const parts = []

        for (let partNumber = 1; partNumber <= plan.partCount; partNumber += 1) {
          const signed = await signRenderPut(slot.storageKey, uploadId, partNumber)
          parts.push({ part_number: partNumber, url: signed.url })
        }

        return {
          method: 'multipart' as const,
          upload_id: uploadId,
          part_size_bytes: plan.partSizeBytes,
          parts,
        }
      })()

  return {
    reel_id: reel.id,
    take_id: slot.takeId,
    storage_key: slot.storageKey,
    filename: input.filename,
    content_type: RENDER_CONTENT_TYPE,
    size_bytes: input.sizeBytes,
    expires_in_minutes: renderExpiresInMinutes(),
    upload,
  }
}

export async function completeRenderUpload(
  userId: string,
  siteUrl: string,
  input: {
    reelId: string
    takeId: string
    storageKey: string
    filename: string
    sizeBytes: number
    uploadId?: string | null
    parts?: Array<{ part_number: number; etag: string }>
  },
) {
  assertRenderFilename(input.filename)
  assertPositiveSize(input.sizeBytes)

  const reel = await getReelByIdForUser(userId, input.reelId)
  const expectedKey = studioRawKey(reel.project.slug, reel.slug, input.takeId, input.filename)

  if (input.storageKey !== expectedKey) {
    throw new ServiceError('BAD_USER_INPUT', 'Invalid storage key for this reel.')
  }

  if (input.uploadId) {
    await completeMultipartUpload(
      input.storageKey,
      input.uploadId,
      (input.parts ?? []).map((part) => ({
        ETag: part.etag.replaceAll('"', ''),
        PartNumber: part.part_number,
      })),
    )
  }

  refuseMissingRenderObject(await uploadObjectExists(input.storageKey))

  const existing = await prisma.take.findFirst({
    where: { id: input.takeId, reelId: reel.id },
  })

  if (!existing || existing.deletedAt || existing.role !== 'render' || existing.originalR2Key !== input.storageKey || existing.filename !== input.filename || existing.sizeBytes !== BigInt(input.sizeBytes)) {
    throw new ServiceError('BAD_USER_INPUT', 'Complete the render upload allocated by begin_render_upload.')
  }
  const take = existing.proxyStatus === 'uploading'
    ? await prisma.take.update({ where: { id: existing.id }, data: { proxyStatus: 'pending', encodeError: null } })
    : existing
  if (existing.proxyStatus === 'uploading') await queueCreateShadow(take.id)

  const owner = await prisma.user.findUnique({
    where: { id: userId },
    select: { workspaceSlug: true },
  })
  const deepLink = takeDeepLink(siteUrl, take.id, owner?.workspaceSlug)
  const original = await getOriginalUrl(userId, take.id)
  const handoff = buildAgentvideoHandoff({
    takeId: take.id,
    reelId: reel.id,
    reelSlug: reel.slug,
    projectName: reel.project.name,
    filename: take.filename,
    mediaType: take.mediaType,
    proxyStatus: take.proxyStatus,
    deepLink,
  })

  return {
    take_id: take.id,
    reel_id: reel.id,
    role: 'render' as const,
    filename: take.filename,
    deep_link: handoff.deepLink,
    url: original.url,
    expires_in_minutes: READ_URL_TTL_MINUTES,
  }
}

export async function getTakePage(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  return {
    id: take.id,
    reelId: take.reelId,
    projectId: take.reel.projectId,
    filename: take.filename,
    mediaType: take.mediaType,
    proxyStatus: take.proxyStatus,
    role: take.role,
  }
}
