import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { createSupabaseServiceClient } from '../../lib/supabase'

const PROJECT_CAP = 5

export type AccountSummary = {
  plan: 'free'
  projectsThisMonth: number
  projectCap: number
  agentCount: number
  projectCount: number
  versionCount: number
  noteCount: number
}

function startOfMonth(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1)
}

function activeTokens(userId: string, now: Date) {
  return {
    userId,
    revokedAt: null,
    OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
  }
}

export async function getAccountSummary(userId: string): Promise<AccountSummary> {
  const now = new Date()
  const monthStart = startOfMonth(now)
  const [projectsThisMonth, agentCount, projectCount, versionCount, noteCount] = await Promise.all([
    prisma.project.count({
      where: { userId, deletedAt: null, createdAt: { gte: monthStart } },
    }),
    prisma.mcpToken.count({ where: activeTokens(userId, now) }),
    prisma.project.count({ where: { userId, deletedAt: null } }),
    prisma.take.count({
      where: {
        role: 'render',
        reel: { deletedAt: null, project: { userId, deletedAt: null } },
      },
    }),
    prisma.check.count({ where: { userId } }),
  ])

  return {
    plan: 'free',
    projectsThisMonth,
    projectCap: PROJECT_CAP,
    agentCount,
    projectCount,
    versionCount,
    noteCount,
  }
}

export async function updateAccountName(userId: string, name: string) {
  const trimmed = name.trim()

  if (!trimmed) {
    throw new ServiceError('BAD_USER_INPUT', 'Name is required.')
  }

  return prisma.user.update({
    where: { id: userId },
    data: { name: trimmed },
  })
}

export async function deleteAccount(userId: string): Promise<void> {
  const supabase = createSupabaseServiceClient()

  await prisma.user.delete({ where: { id: userId } })

  const { error } = await supabase.auth.admin.deleteUser(userId)

  if (error) {
    throw new ServiceError('INTERNAL', 'The account data was removed, but the sign-in could not be deleted.')
  }
}
