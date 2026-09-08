import type { ReelStatus, Run } from '@prisma/client'
import { getSupabaseUrl } from './supabase'

export type ReelRunUpdatedPayload = {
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

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

function isBroadcastConfigured(): boolean {
  return Boolean(
    getSupabaseUrl()
      && readEnv('SUPABASE_SERVICE_ROLE_KEY'),
  )
}

export function reelChannel(reelId: string): string {
  return `reels:${reelId}`
}

export function userChannel(userId: string): string {
  return `users:${userId}`
}

type BroadcastMessage = {
  topic: string
  event: string
  payload: Record<string, unknown>
  private: boolean
}

async function broadcastViaRest(messages: BroadcastMessage[]): Promise<void> {
  if (!isBroadcastConfigured()) {
    return
  }

  const url = `${getSupabaseUrl().replace(/\/$/, '')}/realtime/v1/api/broadcast`
  const serviceKey = readEnv('SUPABASE_SERVICE_ROLE_KEY')

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ messages }),
    })

    if (!response.ok) {
      const body = await response.text().catch(() => '')
      throw new Error(`Broadcast failed (${response.status}): ${body}`)
    }
  } catch (error) {
    console.warn('[broadcast] Failed to publish event', { error })
  }
}

export async function broadcast(
  channel: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await broadcastViaRest([
    {
      topic: channel,
      event,
      payload,
      private: true,
    },
  ])
}

export async function broadcastToChannels(
  channels: string[],
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  if (!isBroadcastConfigured() || channels.length === 0) {
    return
  }

  const messages = channels.map((channel) => ({
    topic: channel,
    event,
    payload,
    private: true,
  }))

  await broadcastViaRest(messages)
}

export function buildReelRunUpdatedPayload(input: {
  run: Run
  userId: string
  reelStatus: ReelStatus
  signatureLabel?: string | null
  versionNumber?: number | null
  mediaUrl?: string | null
  mediaMimeType?: string | null
  posterUrl?: string | null
}): ReelRunUpdatedPayload {
  return {
    reelId: input.run.reelId,
    runId: input.run.id,
    status: input.run.status,
    phase: input.run.phase,
    headline: input.run.headline,
    signatureLabel: input.signatureLabel ?? null,
    versionNumber: input.versionNumber ?? null,
    reelStatus: input.reelStatus,
    mediaUrl: input.mediaUrl ?? null,
    mediaMimeType: input.mediaMimeType ?? null,
    posterUrl: input.posterUrl ?? null,
    updatedAt: input.run.updatedAt.toISOString(),
  }
}

export async function broadcastReelRunUpdated(
  userId: string,
  reelId: string,
  payload: ReelRunUpdatedPayload,
): Promise<void> {
  await broadcastToChannels(
    [userChannel(userId), reelChannel(reelId)],
    'ReelRunUpdated',
    payload as unknown as Record<string, unknown>,
  )
}

export type ReelVersionUpdatedPayload = {
  reelId: string
  versionId: string
  versionNumber: number
  reelStatus: string
  updatedAt: string
}

export function buildReelVersionUpdatedPayload(input: {
  reelId: string
  versionId: string
  versionNumber: number
  reelStatus: string
}): ReelVersionUpdatedPayload {
  return {
    reelId: input.reelId,
    versionId: input.versionId,
    versionNumber: input.versionNumber,
    reelStatus: input.reelStatus,
    updatedAt: new Date().toISOString(),
  }
}

export async function broadcastReelVersionUpdated(
  userId: string,
  reelId: string,
  payload: ReelVersionUpdatedPayload,
): Promise<void> {
  await broadcastToChannels(
    [userChannel(userId), reelChannel(reelId)],
    'ReelVersionUpdated',
    payload as unknown as Record<string, unknown>,
  )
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

export async function broadcastSourceClipUpdated(
  userId: string,
  reelId: string,
  payload: SourceClipUpdatedPayload,
): Promise<void> {
  await broadcastToChannels(
    [reelChannel(reelId)],
    'SourceClipUpdated',
    payload as unknown as Record<string, unknown>,
  )
}

export async function broadcastRunEventRecorded(
  userId: string,
  reelId: string,
  payload: RunEventRecordedPayload,
): Promise<void> {
  await broadcastToChannels(
    [reelChannel(reelId)],
    'RunEventRecorded',
    payload as unknown as Record<string, unknown>,
  )
}
