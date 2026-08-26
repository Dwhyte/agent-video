export type ReelSummary = {
  id: string
  name: string | null
  status: string
  projectId: string
  projectName: string
  projectIsSystem: boolean
  latestVersionNumber: number | null
  mediaUrl: string | null
  mediaMimeType: string | null
  createdAt: string
  updatedAt: string
  agentHeadline: string | null
  signatureLabel: string | null
  sourceCount: number
  runPhase: string | null
}

export type ReelRunOverlay = {
  status?: string
  agentHeadline?: string | null
  signatureLabel?: string | null
  latestVersionNumber?: number | null
  mediaUrl?: string | null
  mediaMimeType?: string | null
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
  updatedAt: string
}
