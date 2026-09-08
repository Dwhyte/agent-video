import { useMutation, useQueryCache } from '@pinia/colada'

import {
  deletedReelsListQuery,
  REEL_KEYS,
  reelsListQuery,
  type ReelsListData,
} from '~/features/reels/queries'

type SoftDeleteReelContext = {
  previousList: ReelsListData | undefined
  previousDeleted: ReelsListData | undefined
}

export function useSoftDeleteReel() {
  const { $trpc } = useNuxtApp()
  const queryCache = useQueryCache()

  return useMutation<{ id: string }, string, Error, SoftDeleteReelContext>({
    onMutate(reelId) {
      const previousList = queryCache.getQueryData<ReelsListData>(reelsListQuery.key)
      const previousDeleted = queryCache.getQueryData<ReelsListData>(
        deletedReelsListQuery.key,
      )
      const reel = previousList?.find((entry) => entry.id === reelId)

      queryCache.setQueryData(
        reelsListQuery.key,
        (currentList) => (currentList ?? []).filter((entry) => entry.id !== reelId),
      )

      if (reel) {
        queryCache.setQueryData(deletedReelsListQuery.key, (deleted) => {
          const existing = deleted ?? []

          if (existing.some((entry) => entry.id === reelId)) {
            return existing
          }

          return [{ ...reel, deletedAt: new Date().toISOString() }, ...existing]
        })
      }

      queryCache.cancelQueries({ key: REEL_KEYS.list() })
      queryCache.cancelQueries({ key: REEL_KEYS.deleted() })

      return { previousList, previousDeleted }
    },

    mutation: (reelId) => $trpc.reels.softDelete.mutate({ reelId }),

    onError(_error, reelId, context) {
      if (context?.previousList !== undefined) {
        queryCache.setQueryData(reelsListQuery.key, context.previousList)
      }

      if (context?.previousDeleted !== undefined) {
        queryCache.setQueryData(deletedReelsListQuery.key, context.previousDeleted)
      } else {
        queryCache.setQueryData(deletedReelsListQuery.key, (deleted) =>
          (deleted ?? []).filter((entry) => entry.id !== reelId),
        )
      }
    },
  })
}
