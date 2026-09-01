import { useQueryCache } from '@pinia/colada'
import { REEL_KEYS } from '~/features/reels/queries'

export function useReelsRefresh() {
  const queryCache = useQueryCache()

  function notifyReelsChanged(): void {
    void queryCache.invalidateQueries({ key: REEL_KEYS.root })
  }

  return {
    notifyReelsChanged,
  }
}
