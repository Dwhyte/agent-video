import type { RealtimeChannel } from '@supabase/supabase-js'

import type {
  ReelRunBroadcastPayload,
  ReelRealtimeEvent,
  ReelVersionUpdatedPayload,
  RunEventRecordedPayload,
  SourceClipUpdatedPayload,
} from '~/types/realtime'

export function useReelChannel(
  reelId: MaybeRefOrGetter<string | null | undefined>,
  onEvent: (event: ReelRealtimeEvent) => void,
): { isSubscribed: Ref<boolean> } {
  const supabase = useSupabaseClient()
  const isSubscribed = ref(false)
  let channel: RealtimeChannel | null = null
  let subscribedReelId: string | null = null

  function unsubscribe(): void {
    if (channel && subscribedReelId) {
      void supabase.removeChannel(channel)
    }

    channel = null
    subscribedReelId = null
    isSubscribed.value = false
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
            payload: message.payload as ReelVersionUpdatedPayload,
          })
        },
      )
      .on(
        'broadcast',
        { event: 'SourceClipUpdated' },
        (message) => {
          onEvent({
            type: 'SourceClipUpdated',
            payload: message.payload as SourceClipUpdatedPayload,
          })
        },
      )
      .on(
        'broadcast',
        { event: 'RunEventRecorded' },
        (message) => {
          onEvent({
            type: 'RunEventRecorded',
            payload: message.payload as RunEventRecordedPayload,
          })
        },
      )
      .subscribe((status) => {
        isSubscribed.value = status === 'SUBSCRIBED'
      })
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

  return { isSubscribed }
}
