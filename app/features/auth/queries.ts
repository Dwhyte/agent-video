import { defineQueryOptions, useQuery, useQueryCache } from '@pinia/colada'
import type { AuthUser } from '~/types/trpc'

export const USER_KEYS = {
  me: () => ['user', 'me'] as const,
}

export const meQuery = defineQueryOptions({
  key: USER_KEYS.me(),
  query: () => useNuxtApp().$trpc.user.me.query(),
})

export function useMe() {
  return useQuery(meQuery)
}

export function useMeQuery() {
  return useMe()
}

export async function finalizeAuthSession(): Promise<AuthUser | null> {
  const { $trpc } = useNuxtApp()
  const queryCache = useQueryCache()

  await queryCache.invalidateQueries({ key: USER_KEYS.me() })

  try {
    return await $trpc.user.me.query()
  } catch {
    return null
  }
}
