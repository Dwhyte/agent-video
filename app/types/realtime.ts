export type ReelRealtimeEvent =
  | {
      type: 'ReelStatusUpdated'
      reelId: string
      status: string
    }
  | {
      type: 'VersionReady'
      reelId: string
      versionId: string
      versionNumber: number
    }
