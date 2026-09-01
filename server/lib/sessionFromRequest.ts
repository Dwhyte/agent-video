import type { H3Event } from 'h3'
import { getHeader } from 'h3'
import type { User as SupabaseAuthUser } from '@supabase/supabase-js'
import { createSupabaseAnonClient } from '../lib/supabase'
import { ensureAppUserFromSupabaseUser } from '../services/auth/ensureAppUser'
import { toUserProfile, type UserProfile } from '../lib/userProfile'

export type RequestAuth = {
  userId: string
  authUser: SupabaseAuthUser
  user: UserProfile
}

function readBearerToken(event: H3Event): string | null {
  const header = getHeader(event, 'authorization')
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null
  }

  return header.slice(7).trim() || null
}

export async function getAuthFromEvent(
  event: H3Event,
): Promise<RequestAuth | null> {
  const token = readBearerToken(event)
  if (!token) {
    return null
  }

  const supabase = createSupabaseAnonClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token)

  if (error || !user?.id) {
    return null
  }

  const dbUser = await ensureAppUserFromSupabaseUser(user)

  return {
    userId: user.id,
    authUser: user,
    user: toUserProfile(dbUser),
  }
}
