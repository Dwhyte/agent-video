import type { ReelRunBroadcastPayload } from '~/types/reel'

export type { ReelRunBroadcastPayload }

export type ReelVersionBroadcastPayload = {
  reelId: string
  versionId: string
  versionNumber: number
  reelStatus: string
  updatedAt: string
}

export type ReelRealtimeEvent =
  | {
      type: 'ReelRunUpdated'
      payload: ReelRunBroadcastPayload
    }
  | {
      type: 'ReelVersionUpdated'
      payload: ReelVersionBroadcastPayload
    }
