import { existsSync, readFileSync } from 'node:fs'
import https from 'node:https'
import { join } from 'node:path'
import Pusher from 'pusher'
import type { ReelStatus } from '@prisma/client'

export type ReelStatusUpdatedPayload = {
  reelId: string
  status: ReelStatus
}

export type VersionReadyPayload = {
  reelId: string
  versionId: string
  versionNumber: number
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

/**
 * Node does not use the macOS/Windows trust store, so mkcert-issued Soketi
 * certs fail with UNABLE_TO_VERIFY_LEAF_SIGNATURE. Trust the local CA when
 * present; otherwise skip verification only for loopback HTTPS.
 */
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

export async function broadcastReelStatusUpdated(
  reelId: string,
  status: ReelStatus,
): Promise<void> {
  await broadcast(reelChannel(reelId), 'ReelStatusUpdated', { reelId, status })
}

export async function broadcastVersionReady(
  reelId: string,
  versionId: string,
  versionNumber: number,
): Promise<void> {
  await broadcast(reelChannel(reelId), 'VersionReady', {
    reelId,
    versionId,
    versionNumber,
  })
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
