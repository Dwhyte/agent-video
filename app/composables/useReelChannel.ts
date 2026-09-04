import type { RealtimeChannel } from '@supabase/supabase-js'

import type {
  ReelRunBroadcastPayload,
  ReelRealtimeEvent,
  ReelVersionBroadcastPayload,
} from '~/types/realtime'

export function useReelChannel(
  reelId: MaybeRefOrGetter<string | null | undefined>,
  onEvent: (event: ReelRealtimeEvent) => void,
): void {
  const supabase = useSupabaseClient()
  let channel: RealtimeChannel | null = null
  let subscribedReelId: string | null = null

  function unsubscribe(): void {
    if (channel && subscribedReelId) {
      void supabase.removeChannel(channel)
    }

    channel = null
    subscribedReelId = null
  }

  function subscribe(nextReelId: string): void {
    if (subscribedReelId === nextReelId) {
      return
    }

    unsubscribe()

    subscribedReelId = nextReelId
    channel = supabase
      .channel(`reels:${nextReelId}`, { config: { private: true } })
      .on(
        'broadcast',
        { event: 'ReelRunUpdated' },
        (message) => {
          onEvent({
            type: 'ReelRunUpdated',
            payload: message.payload as ReelRunBroadcastPayload,
          })
        },
      )
      .on(
        'broadcast',
        { event: 'ReelVersionUpdated' },
        (message) => {
          onEvent({
            type: 'ReelVersionUpdated',
            payload: message.payload as ReelVersionBroadcastPayload,
          })
        },
      )
      .subscribe()
  }

  watch(
    () => toValue(reelId),
    (nextReelId) => {
      if (!nextReelId) {
        unsubscribe()
        return
      }

      subscribe(nextReelId)
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    unsubscribe()
  })
}
