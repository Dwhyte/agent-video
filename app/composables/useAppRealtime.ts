import { useQueryCache } from '@pinia/colada'
import { REVIEW_KEYS } from '~/features/review/queries'
import { STUDIO_KEYS } from '~/features/studio/queries'
import type { RealtimeChannel } from '@supabase/supabase-js'

import { useMe } from '~/features/auth/queries'
import type { ReelRunBroadcastPayload } from '~/types/realtime'
import { useRealtimeStore, type RealtimeConnectionStatus } from '~/stores/realtime'
import { useWorkspaceRunsStore } from '~/stores/workspaceRuns'

function mapSubscribeStatus(status: string): RealtimeConnectionStatus {
  if (status === 'SUBSCRIBED') {
    return 'connected'
  }

  if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
    return 'disconnected'
  }

  return 'connecting'
}

export function useAppRealtime(): void {
  const supabase = useSupabaseClient()
  const queryCache = useQueryCache()
  const refreshReview = () => {
    void queryCache.invalidateQueries({ key: REVIEW_KEYS.root })
    void queryCache.invalidateQueries({ key: STUDIO_KEYS.root })
  }
  const { data: user } = useMe()
  const workspaceRuns = useWorkspaceRunsStore()
  const realtime = useRealtimeStore()

  let channel: RealtimeChannel | null = null
  let channelName: string | null = null

  function unsubscribe(): void {
    if (channel) {
      void supabase.removeChannel(channel)
    }

    channel = null
    channelName = null
  }

  function subscribe(userId: string): void {
    const nextChannel = `users:${userId}`

    if (channelName === nextChannel) {
      return
    }

    unsubscribe()
    channelName = nextChannel
    realtime.setConnectionStatus('connecting')

    channel = supabase
      .channel(nextChannel, { config: { private: true } })
      .on(
        'broadcast',
        { event: 'ReelRunUpdated' },
        (message) => {
          workspaceRuns.applyBroadcast(message.payload as ReelRunBroadcastPayload)
        },
      )
      .on('broadcast', { event: 'ProjectReviewUpdated' }, refreshReview)
      .on('broadcast', { event: 'TakeUpdated' }, refreshReview)
      .subscribe((status) => {
        realtime.setConnectionStatus(mapSubscribeStatus(status))
      })
  }

  watch(
    () => user.value?.id ?? null,
    (userId) => {
      workspaceRuns.reset()

      if (userId) {
        subscribe(userId)
      } else {
        unsubscribe()
        realtime.setConnectionStatus('idle')
      }
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    unsubscribe()
  })
}
