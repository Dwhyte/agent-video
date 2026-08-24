import { useMe } from '~/features/auth/queries'
import type { ReelRunBroadcastPayload } from '~/types/realtime'
import { useRealtimeStore, type RealtimeConnectionStatus } from '~/stores/realtime'
import { useWorkspaceRunsStore } from '~/stores/workspaceRuns'

function mapPusherState(state: string): RealtimeConnectionStatus {
  if (state === 'connected') {
    return 'connected'
  }

  if (state === 'connecting' || state === 'unavailable') {
    return 'connecting'
  }

  return 'disconnected'
}

export function useAppRealtime(): void {
  const { $pusher } = useNuxtApp()
  const { data: user } = useMe()
  const workspaceRuns = useWorkspaceRunsStore()
  const realtime = useRealtimeStore()

  let channelName: string | null = null
  let connectionBound = false

  function bindConnectionStatus(): void {
    if (connectionBound || !$pusher) {
      return
    }

    const connection = $pusher.connection

    connectionBound = true
    realtime.setConnectionStatus(mapPusherState(connection.state))

    connection.bind('state_change', (states: { current: string }) => {
      realtime.setConnectionStatus(mapPusherState(states.current))
    })
  }

  function subscribe(userId: string): void {
    if (!$pusher) {
      return
    }

    bindConnectionStatus()

    const nextChannel = `private-users.${userId}`

    if (channelName === nextChannel) {
      return
    }

    unsubscribe()

    channelName = nextChannel

    const channel = $pusher.subscribe(nextChannel)

    channel.bind('ReelRunUpdated', (payload: ReelRunBroadcastPayload) => {
      workspaceRuns.applyBroadcast(payload)
    })
  }

  function unsubscribe(): void {
    if (channelName === null || !$pusher) {
      return
    }

    $pusher.unsubscribe(channelName)
    channelName = null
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
