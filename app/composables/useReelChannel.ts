import type { Channel } from 'pusher-js'

import type { ReelRunBroadcastPayload, ReelRealtimeEvent } from '~/types/realtime'

export function useReelChannel(
  reelId: MaybeRefOrGetter<string | null | undefined>,
  onEvent: (event: ReelRealtimeEvent) => void,
): void {
  const { $pusher } = useNuxtApp()
  let channel: Channel | null = null
  let subscribedReelId: string | null = null

  function unsubscribe(): void {
    if (channel && subscribedReelId) {
      channel.unbind('ReelRunUpdated')
      $pusher?.unsubscribe(`private-reels.${subscribedReelId}`)
    }

    channel = null
    subscribedReelId = null
  }

  function subscribe(nextReelId: string): void {
    if (!$pusher || subscribedReelId === nextReelId) {
      return
    }

    unsubscribe()

    subscribedReelId = nextReelId
    channel = $pusher.subscribe(`private-reels.${nextReelId}`)

    channel.bind('ReelRunUpdated', (payload: ReelRunBroadcastPayload) => {
      onEvent({
        type: 'ReelRunUpdated',
        payload,
      })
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
}
