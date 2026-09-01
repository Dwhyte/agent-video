import { defineQueryOptions, useQuery, useQueryCache } from '@pinia/colada'
import type { AuthUser } from '~/types/trpc'

export const USER_KEYS = {
  me: () => ['user', 'me'] as const,
}

export const meQuery = defineQueryOptions({
  key: USER_KEYS.me(),
  query: () => useNuxtApp().$trpc.user.me.query(),
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
})

export function useMe() {
  return useQuery(meQuery)
}

export function useMeQuery() {
  return useMe()
}

async function loadCurrentUser(force: boolean): Promise<AuthUser | null> {
  const queryCache = useQueryCache()

  try {
    const entry = queryCache.ensure(meQuery)
    const state = await (force ? queryCache.fetch(entry) : queryCache.refresh(entry))

    if (state.status === 'error') {
      return null
    }

    return state.data ?? null
  } catch {
    return null
  }
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  return loadCurrentUser(false)
}

export async function finalizeAuthSession(): Promise<AuthUser | null> {
  return loadCurrentUser(true)
}
