import type { Channel } from 'pusher-js'
import type { ReelRealtimeEvent } from '~/types/realtime'

export function useReelChannel(
  reelId: MaybeRefOrGetter<string | null | undefined>,
  onEvent: (event: ReelRealtimeEvent) => void,
): void {
  const { $pusher } = useNuxtApp()
  let channel: Channel | null = null
  let subscribedReelId: string | null = null

  function unsubscribe(): void {
    if (channel && subscribedReelId) {
      channel.unbind('ReelStatusUpdated')
      channel.unbind('VersionReady')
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

    channel.bind('ReelStatusUpdated', (payload: { reelId: string; status: string }) => {
      onEvent({
        type: 'ReelStatusUpdated',
        reelId: payload.reelId,
        status: payload.status,
      })
    })

    channel.bind(
      'VersionReady',
      (payload: { reelId: string; versionId: string; versionNumber: number }) => {
        onEvent({
          type: 'VersionReady',
          reelId: payload.reelId,
          versionId: payload.versionId,
          versionNumber: payload.versionNumber,
        })
      },
    )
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
