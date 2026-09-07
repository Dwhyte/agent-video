import { defineQueryOptions, useQuery, useQueryCache } from '@pinia/colada'
import type { inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from 'agentvideo/trpc'
import type { ReelSummary } from '~/types/reel'

export type ReelsListData = inferRouterOutputs<AppRouter>['reels']['list']

export const REEL_KEYS = {
  root: ['reels'] as const,
  list: () => [...REEL_KEYS.root, 'list'] as const,
  deleted: () => [...REEL_KEYS.root, 'deleted'] as const,
  detail: (id: string) => [...REEL_KEYS.root, 'detail', id] as const,
}

function reusePosterUrls(
  next: ReelSummary[],
  previous: ReelSummary[] | undefined,
): ReelSummary[] {
  if (!previous || previous.length === 0) {
    return next
  }

  const byId = new Map(previous.map((reel) => [reel.id, reel]))

  return next.map((reel) => {
    const existing = byId.get(reel.id)

    if (existing?.latestVersionNumber === reel.latestVersionNumber) {
      return {
        ...reel,
        mediaUrl: existing.mediaUrl ?? reel.mediaUrl,
        mediaMimeType: reel.mediaMimeType ?? existing.mediaMimeType,
        posterUrl: reel.posterUrl ?? existing.posterUrl,
      }
    }

    return reel
  })
}

export const reelsListQuery = defineQueryOptions({
  key: REEL_KEYS.list(),
  query: () => useNuxtApp().$trpc.reels.list.query(),
})

export const deletedReelsListQuery = defineQueryOptions({
  key: REEL_KEYS.deleted(),
  query: () => useNuxtApp().$trpc.reels.listDeleted.query(),
})

export const reelQuery = defineQueryOptions((reelId: string) => ({
  key: REEL_KEYS.detail(reelId),
  query: () => useNuxtApp().$trpc.reels.get.query({ reelId }),
}))

export function useReelsList() {
  const queryCache = useQueryCache()

  return useQuery({
    ...reelsListQuery,
    query: async () => {
      const next = await useNuxtApp().$trpc.reels.list.query()
      return reusePosterUrls(
        next,
        queryCache.getQueryData(reelsListQuery.key),
      )
    },
  })
}

export function useDeletedReelsList() {
  return useQuery(deletedReelsListQuery)
}

export function useReel(reelId: MaybeRefOrGetter<string>) {
  return useQuery(() => reelQuery(toValue(reelId)))
}
