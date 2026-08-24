import type { ReelRunBroadcastPayload } from '~/types/reel'

export type { ReelRunBroadcastPayload }

export type ReelRealtimeEvent = {
  type: 'ReelRunUpdated'
  payload: ReelRunBroadcastPayload
}
