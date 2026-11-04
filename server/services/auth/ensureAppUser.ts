import type { User as SupabaseAuthUser } from '@supabase/supabase-js'
import type { User as DbUser } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { generateWorkspaceSlug } from '../workspace/workspaceSlug'

const readString = (value: unknown): string | null => (
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null
)

function profileFromSupabaseAuthUser(user: SupabaseAuthUser) {
  const metadata = user.user_metadata ?? {}
  const nameFromMeta =
    readString(metadata.full_name)
    ?? readString(metadata.name)
    ?? readString(metadata.given_name)
    ?? ''
  const image =
    readString(metadata.avatar_url)
    ?? readString(metadata.picture)

  return {
    id: user.id,
    email: user.email?.toLowerCase() ?? '',
    name: nameFromMeta,
    image,
    emailVerified: Boolean(user.email_confirmed_at),
  }
}

export async function ensureAppUserFromSupabaseUser(
  authUser: SupabaseAuthUser,
): Promise<DbUser> {
  const profile = profileFromSupabaseAuthUser(authUser)

  const workspaceSlug = profile.name
    ? await generateWorkspaceSlug(profile.name)
    : null

  const user = await prisma.user.upsert({
    where: { id: profile.id },
    create: {
      id: profile.id,
      email: profile.email,
      name: profile.name,
      image: profile.image,
      emailVerified: profile.emailVerified,
      workspaceSlug,
    },
    update: {
      email: profile.email,
      image: profile.image ?? undefined,
      emailVerified: profile.emailVerified,
    },
  })

  if (user.workspaceSlug || !user.name.trim()) {
    return user
  }

  return prisma.user.update({
    where: { id: user.id },
    data: { workspaceSlug: await generateWorkspaceSlug(user.name) },
  })
}

export async function ensureAppUserForWrite(
  userId: string,
  authUser: SupabaseAuthUser,
): Promise<void> {
  if (authUser.id !== userId) {
    throw new ServiceError('UNAUTHENTICATED', 'Invalid session')
  }

  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  })

  if (existing) {
    return
  }

  await ensureAppUserFromSupabaseUser(authUser)
}
