import { useMutation, useQueryCache } from '@pinia/colada'

import { REEL_KEYS, reelsListQuery, type ReelsListData } from '~/features/reels/queries'

type SoftDeleteReelContext = {
  previousList: ReelsListData | undefined
}

export function useSoftDeleteReel() {
  const { $trpc } = useNuxtApp()
  const queryCache = useQueryCache()

  return useMutation<{ id: string }, string, Error, SoftDeleteReelContext>({
    onMutate(reelId) {
      const previousList = queryCache.getQueryData<ReelsListData>(reelsListQuery.key)

      queryCache.setQueryData(
        reelsListQuery.key,
        (currentList) => (currentList ?? []).filter((reel) => reel.id !== reelId),
      )

      queryCache.cancelQueries({ key: REEL_KEYS.list() })

      return { previousList }
    },

    mutation: (reelId) => $trpc.reels.softDelete.mutate({ reelId }),

    onError(_error, _reelId, context) {
      if (context?.previousList !== undefined) {
        queryCache.setQueryData(reelsListQuery.key, context.previousList)
      }
    },

    onSettled() {
      void queryCache.invalidateQueries({ key: REEL_KEYS.root })
    },
  })
}
