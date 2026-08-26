import { existsSync, readFileSync } from 'node:fs'
import https from 'node:https'
import { join } from 'node:path'
import Pusher from 'pusher'
import type { ReelStatus, Run } from '@prisma/client'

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
  updatedAt: string
}

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

function isBroadcastConfigured(): boolean {
  return Boolean(
    readEnv('PUSHER_APP_ID')
      && readEnv('PUSHER_APP_KEY')
      && readEnv('PUSHER_APP_SECRET'),
  )
}

function isLoopbackHost(host: string): boolean {
  return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]'
}

function readLocalTlsCa(): Buffer | undefined {
  const extraCa = readEnv('NODE_EXTRA_CA_CERTS')
  if (extraCa && existsSync(extraCa)) {
    return readFileSync(extraCa)
  }

  const bundledCa = join(process.cwd(), 'certs', 'rootCA.pem')
  if (existsSync(bundledCa)) {
    return readFileSync(bundledCa)
  }

  return undefined
}

function pusherTlsAgent(scheme: string, host: string): https.Agent | undefined {
  if (scheme !== 'https' || !isLoopbackHost(host)) {
    return undefined
  }

  const ca = readLocalTlsCa()
  if (ca) {
    return new https.Agent({ ca })
  }

  return new https.Agent({ rejectUnauthorized: false })
}

let cachedPusher: Pusher | null = null

function getPusherClient(): Pusher | null {
  if (!isBroadcastConfigured()) {
    return null
  }

  if (!cachedPusher) {
    const scheme = readEnv('PUSHER_SCHEME') || 'http'
    const host = readEnv('PUSHER_HOST') || '127.0.0.1'

    cachedPusher = new Pusher({
      appId: readEnv('PUSHER_APP_ID'),
      key: readEnv('PUSHER_APP_KEY'),
      secret: readEnv('PUSHER_APP_SECRET'),
      host,
      port: readEnv('PUSHER_PORT') || '6001',
      useTLS: scheme === 'https',
      agent: pusherTlsAgent(scheme, host),
    })
  }

  return cachedPusher
}

export function reelChannel(reelId: string): string {
  return `private-reels.${reelId}`
}

export function userChannel(userId: string): string {
  return `private-users.${userId}`
}

export async function broadcast(
  channel: string,
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const pusher = getPusherClient()

  if (!pusher) {
    return
  }

  try {
    await pusher.trigger(channel, event, payload)
  } catch (error) {
    console.warn('[broadcast] Failed to publish event', {
      channel,
      event,
      error,
    })
  }
}

export async function broadcastToChannels(
  channels: string[],
  event: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await Promise.all(channels.map((channel) => broadcast(channel, event, payload)))
}

export function buildReelRunUpdatedPayload(input: {
  run: Run
  userId: string
  reelStatus: ReelStatus
  signatureLabel?: string | null
  versionNumber?: number | null
  mediaUrl?: string | null
  mediaMimeType?: string | null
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

export function authorizePrivateChannel(
  socketId: string,
  channelName: string,
): { auth: string; channel_data?: string } | null {
  const pusher = getPusherClient()

  if (!pusher) {
    return null
  }

  return pusher.authorizeChannel(socketId, channelName)
}
