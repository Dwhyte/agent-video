export type ReelSummary = {
  id: string
  name: string | null
  status: string
  tags: string[]
  latestVersionNumber: number | null
  mediaUrl: string | null
  mediaMimeType: string | null
  posterUrl: string | null
  createdAt: string
  updatedAt: string
  agentHeadline: string | null
  signatureLabel: string | null
  sourceCount: number
  sourceBytesTotal: number
  durationSeconds: number | null
  runPhase: string | null
  deletedAt?: string
}

export type ReelSourceClip = {
  id: string
  originalFilename: string
  mimeType: string
  kind: string
  durationSeconds: number | null
  sizeBytes: number
  sort: number
  previewUrl: string | null
}

export type ReelRunOverlay = {
  status?: string
  agentHeadline?: string | null
  signatureLabel?: string | null
  latestVersionNumber?: number | null
  mediaUrl?: string | null
  mediaMimeType?: string | null
  posterUrl?: string | null
  updatedAt?: string
  runPhase?: string | null
}

export type ReelRunBroadcastPayload = {
  reelId: string
  runId: string
  status: string
  phase: string | null
  headline: string | null
  signatureLabel: string | null
  versionNumber: number | null
  reelStatus: string
  mediaUrl: string | null
  mediaMimeType: string | null
  posterUrl: string | null
  updatedAt: string
}
