import type { H3Event } from 'h3'
import { getAuthFromEvent } from '../lib/sessionFromRequest'

export async function createContext(event: H3Event) {
  const auth = await getAuthFromEvent(event)

  return {
    event,
    session: auth ? { userId: auth.userId } : null,
    user: auth?.user ?? null,
    userId: auth?.userId ?? null,
    authUser: auth?.authUser ?? null,
  }
}

export type Context = Awaited<ReturnType<typeof createContext>>
