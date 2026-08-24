import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import {
  isReservedProjectName,
  SYSTEM_PROJECT_NAME,
} from '../../constants/projects'
import { ensureHouseSignatureBook } from '../signature/signatureBookService'

export async function ensureSystemProject(userId: string) {
  const existing = await prisma.project.findFirst({
    where: { userId, isSystem: true },
  })

  if (existing) {
    return existing
  }

  return prisma.project.create({
    data: {
      userId,
      name: SYSTEM_PROJECT_NAME,
      isSystem: true,
    },
  })
}

export async function ensureUserWorkspace(userId: string) {
  const [systemProject] = await Promise.all([
    ensureSystemProject(userId),
    ensureHouseSignatureBook(userId),
  ])

  return { systemProject }
}

export async function listProjectsForUser(userId: string) {
  await ensureUserWorkspace(userId)

  return prisma.project.findMany({
    where: { userId },
    orderBy: [{ isSystem: 'desc' }, { createdAt: 'desc' }],
  })
}

export async function createProjectForUser(userId: string, name: string) {
  const trimmed = name.trim()

  if (!trimmed) {
    throw new ServiceError('BAD_USER_INPUT', 'Project name is required.')
  }

  if (trimmed.length > 80) {
    throw new ServiceError('BAD_USER_INPUT', 'Project name is too long.')
  }

  if (isReservedProjectName(trimmed)) {
    throw new ServiceError(
      'BAD_USER_INPUT',
      `"${SYSTEM_PROJECT_NAME}" is reserved for the system folder.`,
    )
  }

  await ensureUserWorkspace(userId)

  return prisma.project.create({
    data: {
      userId,
      name: trimmed,
      isSystem: false,
    },
  })
}

export async function getProjectForUser(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
  })

  if (!project) {
    throw new ServiceError('NOT_FOUND', 'Project not found.')
  }

  return project
}

export async function deleteProjectIfUnused(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    include: {
      _count: {
        select: { reels: true },
      },
    },
  })

  if (!project) {
    return { deleted: false as const, reason: 'not_found' as const }
  }

  if (project.isSystem) {
    return { deleted: false as const, reason: 'system_project' as const }
  }

  if (project._count.reels > 0) {
    return { deleted: false as const, reason: 'has_reels' as const }
  }

  await prisma.project.delete({
    where: { id: project.id },
  })

  return { deleted: true as const }
}

export function serializeProject(
  project: Awaited<ReturnType<typeof listProjectsForUser>>[number],
) {
  return {
    id: project.id,
    name: project.name,
    isSystem: project.isSystem,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  }
}

export type SerializedProject = ReturnType<typeof serializeProject>
