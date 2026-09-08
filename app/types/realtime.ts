import type {
  ReelRunBroadcastPayload,
  ReelVersionBroadcastPayload,
  RunEventRecordedPayload,
  SourceClipUpdatedPayload,
} from '~/types/reel'

export type { ReelRunBroadcastPayload }

export type ReelVersionUpdatedPayload = ReelVersionBroadcastPayload

export type {
  ReelVersionBroadcastPayload,
  RunEventRecordedPayload,
  SourceClipUpdatedPayload,
} from '~/types/reel'

export type ReelRealtimeEvent =
  | {
      type: 'ReelRunUpdated'
      payload: ReelRunBroadcastPayload
    }
  | {
      type: 'ReelVersionUpdated'
      payload: ReelVersionUpdatedPayload
    }
  | {
      type: 'SourceClipUpdated'
      payload: SourceClipUpdatedPayload
    }
  | {
      type: 'RunEventRecorded'
      payload: RunEventRecordedPayload
    }
