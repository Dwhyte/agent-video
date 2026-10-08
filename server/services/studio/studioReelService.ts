import { tasks } from '@trigger.dev/sdk'
import type { StudioPhase, StudioReelStatus, TakeProxyStatus } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { slugifySegment, slugifyTitle } from '../../lib/slugify'
import { sizeBytesToNumber } from '../../lib/sizeBytes'
import { buildAgentvideoHandoff } from '../mcp/agentTakeHandoff'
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
    await prisma.studioProject.findUnique({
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
    await prisma.studioReel.findUnique({
      where: { projectId_slug: { projectId, slug: candidate } },
    })
  ) {
    candidate = `${slugifyTitle(base)}-${n}`
    n += 1
  }

  return candidate
}

async function nextGeneratedReelSlug(projectId: string): Promise<string> {
  const count = await prisma.studioReel.count({ where: { projectId } })

  let candidate = `reel-${count + 1}`
  let n = count + 1

  while (
    await prisma.studioReel.findUnique({
      where: { projectId_slug: { projectId, slug: candidate } },
    })
  ) {
    n += 1
    candidate = `reel-${n}`
  }

  return candidate
}

export async function ensureInboxProject(userId: string) {
  const existing = await prisma.studioProject.findUnique({
    where: { userId_slug: { userId, slug: INBOX_PROJECT_SLUG } },
  })

  if (existing) {
    return existing
  }

  return prisma.studioProject.create({
    data: {
      userId,
      slug: INBOX_PROJECT_SLUG,
      name: INBOX_PROJECT_NAME,
    },
  })
}

async function getProjectForUser(userId: string, projectSlug: string) {
  const project = await prisma.studioProject.findUnique({
    where: { userId_slug: { userId, slug: projectSlug } },
  })

  if (!project) {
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
  const reel = await prisma.studioReel.findUnique({
    where: { projectId_slug: { projectId: project.id, slug: reelSlug } },
    include: { project: true, takes: { orderBy: { createdAt: 'asc' } } },
  })

  if (!reel || reel.project.userId !== userId) {
    throw new ServiceError('NOT_FOUND', `Reel "${reelSlug}" was not found.`)
  }

  return reel
}

async function getTakeForUser(userId: string, takeId: string) {
  const take = await prisma.take.findUnique({
    where: { id: takeId },
    include: {
      studioReel: {
        include: { project: true },
      },
    },
  })

  if (!take || take.studioReel.project.userId !== userId) {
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
  phase: StudioPhase | null
  step: number | null
  status: StudioReelStatus
  scheduledFor: Date | null
  takes: SerializedTake[]
  createdAt: Date
  updatedAt: Date
}

export function serializeStudioReel(reel: {
  id: string
  slug: string
  name: string | null
  phase: StudioPhase | null
  step: number | null
  status: StudioReelStatus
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
    phase: reel.phase,
    step: reel.step,
    status: reel.status,
    scheduledFor: reel.scheduledFor,
    takes: reel.takes.map(serializeTake),
    createdAt: reel.createdAt,
    updatedAt: reel.updatedAt,
  }
}

export async function listProjects(userId: string) {
  return prisma.studioProject.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
  })
}

export async function createProject(
  userId: string,
  input: { name: string; slug?: string },
) {
  const slug = input.slug
    ? await uniqueProjectSlug(userId, input.slug)
    : await uniqueProjectSlug(userId, input.name)

  return prisma.studioProject.create({
    data: {
      userId,
      slug,
      name: input.name.trim(),
    },
  })
}

export async function listReels(
  userId: string,
  projectSlug: string,
  phase?: StudioPhase,
) {
  const project =
    projectSlug === INBOX_PROJECT_SLUG
      ? await ensureInboxProject(userId)
      : await getProjectForUser(userId, projectSlug)

  const reels = await prisma.studioReel.findMany({
    where: {
      projectId: project.id,
      ...(phase ? { phase } : {}),
    },
    include: {
      project: true,
      takes: { orderBy: { createdAt: 'asc' } },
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

  const reel = await prisma.studioReel.create({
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

  await prisma.studioProject.update({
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
      studioReelId: reel.id,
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
  await tasks.trigger('create-shadow', { takeId })
}

export async function completeRawUpload(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  if (take.proxyStatus !== 'uploading') {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'This take is not waiting for upload completion.',
    )
  }

  const isVideo = take.mediaType.startsWith('video/')

  if (isVideo) {
    const updated = await prisma.take.update({
      where: { id: take.id },
      data: { proxyStatus: 'pending', encodeError: null },
    })

    await queueCreateShadow(updated.id)

    return serializeTake(updated)
  }

  const updated = await prisma.take.update({
    where: { id: take.id },
    data: { proxyStatus: 'skipped', encodeError: null },
  })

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

export async function retryShadow(userId: string, takeId: string) {
  const take = await getTakeForUser(userId, takeId)

  if (!take.mediaType.startsWith('video/')) {
    throw new ServiceError('BAD_USER_INPUT', 'Shadow encode applies to video only.')
  }

  if (take.proxyStatus === 'uploading') {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'Finish the upload before retrying shadow encode.',
    )
  }

  const updated = await prisma.take.update({
    where: { id: take.id },
    data: {
      proxyStatus: 'pending',
      encodeError: null,
    },
  })

  await queueCreateShadow(updated.id)

  return serializeTake(updated)
}

/** MCP + slug lookups (same ownership rules). */
export async function listReelsBySlugs(
  userId: string,
  projectSlug: string,
  phase?: StudioPhase,
) {
  return listReels(userId, projectSlug, phase)
}

export async function listTakesBySlugs(
  userId: string,
  projectSlug: string,
  reelSlug: string,
) {
  const reel = await getReelForUser(userId, projectSlug, reelSlug)

  return reel.takes.map(serializeTake)
}

export async function getMediaUrlBySlugs(
  userId: string,
  projectSlug: string,
  reelSlug: string,
  takeId: string,
) {
  const reel = await getReelForUser(userId, projectSlug, reelSlug)
  const take = reel.takes.find((entry) => entry.id === takeId)

  if (!take) {
    throw new ServiceError('NOT_FOUND', 'Take was not found on this reel.')
  }

  return getMediaUrl(userId, takeId)
}

export async function getOriginalUrlBySlugs(
  userId: string,
  projectSlug: string,
  reelSlug: string,
  takeId: string,
) {
  await getReelForUser(userId, projectSlug, reelSlug)

  return getOriginalUrl(userId, takeId)
}

function iso(value: Date): string {
  return value.toISOString()
}

export function sprintReelFilter(userId: string) {
  return {
    slug: { not: '' as const },
    project: { userId },
  }
}

export async function listSprintReels(userId: string) {
  const reels = await prisma.studioReel.findMany({
    where: sprintReelFilter(userId),
    include: {
      takes: true,
    },
    orderBy: { updatedAt: 'desc' },
  })

  return reels.map((reel) => ({
    id: reel.id,
    slug: reel.slug,
    keyword: reel.phase,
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
  const reel = await prisma.studioReel.findFirst({
    where: { id: reelId, project: { userId } },
    include: { takes: { orderBy: { createdAt: 'asc' } } },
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
      shadowAttempt: 0,
      createdAt: iso(take.createdAt),
    })),
  }
}

async function getReelByIdForUser(userId: string, reelId: string) {
  const reel = await prisma.studioReel.findFirst({
    where: { id: reelId, project: { userId } },
    include: { project: true },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel was not found.')
  }

  return reel
}

export function takeDeepLink(siteUrl: string, takeId: string): string {
  return `${siteUrl.replace(/\/$/, '')}/takes/${takeId}`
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
    where: { id: input.takeId, studioReelId: reel.id },
  })

  const take = existing
    ? await prisma.take.update({
        where: { id: existing.id },
        data: {
          role: 'render',
          filename: input.filename,
          mediaType: RENDER_CONTENT_TYPE,
          sizeBytes: BigInt(input.sizeBytes),
          originalR2Key: input.storageKey,
          proxyStatus: 'pending',
          encodeError: null,
        },
      })
    : await prisma.take.create({
        data: {
          id: input.takeId,
          studioReelId: reel.id,
          role: 'render',
          filename: input.filename,
          mediaType: RENDER_CONTENT_TYPE,
          sizeBytes: BigInt(input.sizeBytes),
          originalR2Key: input.storageKey,
          proxyR2Key: studioProxyKey(reel.project.slug, reel.slug, input.takeId),
          proxyStatus: 'pending',
        },
      })

  await queueCreateShadow(take.id)

  const deepLink = takeDeepLink(siteUrl, take.id)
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
    reelId: take.studioReelId,
    filename: take.filename,
    mediaType: take.mediaType,
    proxyStatus: take.proxyStatus,
    role: take.role,
  }
}
