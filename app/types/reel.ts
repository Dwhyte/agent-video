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

export type SourceClipIngestState =
  | 'queued'
  | 'uploading'
  | 'stored'
  | 'reading'
  | 'read'
  | 'failed'

export type ReelSourceClip = {
  id: string
  originalFilename: string
  mimeType: string
  kind: string
  durationSeconds: number | null
  sizeBytes: number
  sort: number
  previewUrl: string | null
  transcript?: string | null
  ingestState?: SourceClipIngestState
  posterUrl?: string | null
  bytesReceived?: number
  error?: string | null
}

export type ReelRunEvent = {
  id: string
  runId: string
  kind: string
  body: string
  why: string | null
  author: string
  pending: boolean
  clipId: string | null
  versionId: string | null
  occurredAt: string
}

export type ReelDetail = {
  id: string
  name: string | null
  status: string
  prompt: string | null
  createdAt: string
  updatedAt: string
  sourceBytesTotal: number
  sourceClips: ReelSourceClip[]
  pendingSources: number
  runEvents: ReelRunEvent[]
  rail: RailEntry[]
  signatureLabel: string | null
  versions: unknown[]
  currentVersion: unknown | null
  latestRun: {
    id: string
    kind: string
    status: string
    phase: string | null
    headline: string | null
  } | null
}

export type RailEntry = {
  id: string
  kind: 'beat' | 'chat'
  runId?: string
  role?: string
  body: string
  why: string | null
  author: string
  pending: boolean
  clipId: string | null
  versionId: string | null
  occurredAt: string
}

export type IngestStage = 'reading' | 'deciding' | 'idle'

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

export type SourceClipUpdatedPayload = {
  reelId: string
  clipId: string
  sort: number
  ingestState: string
  name: string
  durationSeconds: number | null
  transcript: string | null
  posterUrl: string | null
  bytesReceived: number
  sizeBytes: number
  error: string | null
  updatedAt: string
}

export type RunEventRecordedPayload = {
  reelId: string
  runId: string
  eventId: string
  kind: string
  body: string
  why: string | null
  author: string
  pending: boolean
  clipId: string | null
  versionId: string | null
  occurredAt: string
}

export type ReelVersionBroadcastPayload = {
  reelId: string
  versionId: string
  versionNumber: number
  reelStatus: string
  updatedAt: string
}
