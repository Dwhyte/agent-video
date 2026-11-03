import { getSupabaseUrl } from './supabase'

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
