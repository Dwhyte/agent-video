import { randomUUID } from 'node:crypto'

type SseSession = {
  userId: string
  messages: string[]
  expiresAt: number
}

const sessions = new Map<string, SseSession>()
const TTL_MS = 2 * 60 * 1000

function prune(): void {
  const now = Date.now()

  for (const [id, session] of sessions) {
    if (session.expiresAt < now) {
      sessions.delete(id)
    }
  }
}

export function openSseSession(userId: string): string {
  prune()
  const sessionId = randomUUID()

  sessions.set(sessionId, {
    userId,
    messages: [],
    expiresAt: Date.now() + TTL_MS,
  })

  return sessionId
}

export function sseSessionOwner(sessionId: string): string | null {
  const session = sessions.get(sessionId)

  if (!session || session.expiresAt < Date.now()) {
    return null
  }

  return session.userId
}

export function pushSseMessage(sessionId: string, message: string): void {
  const session = sessions.get(sessionId)

  if (!session) {
    return
  }

  session.messages.push(message)
  session.expiresAt = Date.now() + TTL_MS
}

export function pullSseMessages(sessionId: string): string[] {
  const session = sessions.get(sessionId)

  if (!session) {
    return []
  }

  const messages = session.messages.splice(0)

  return messages
}

export function closeSseSession(sessionId: string): void {
  sessions.delete(sessionId)
}

export function sseEndpointFrame(url: string): string {
  return `event: endpoint\ndata: ${url}\n\n`
}

export function sseMessageFrame(json: string): string {
  const lines = json.split('\n').map((line) => `data: ${line}`)

  return `event: message\n${lines.join('\n')}\n\n`
}

export function sseCommentFrame(): string {
  return ': ping\n\n'
}

export function sseDataPayloads(raw: string): string[] {
  const payloads: string[] = []

  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith('data: ')) {
      payloads.push(line.slice(6))
    }
  }

  return payloads
}
