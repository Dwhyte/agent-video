import { prisma } from '../../lib/prisma'

// Stored in Postgres, not process memory: on Cloudflare the SSE stream and the POSTs that feed
// it can run in different isolates.

const TTL_MS = 2 * 60 * 1000

function expiry(): Date {
  return new Date(Date.now() + TTL_MS)
}

export async function openSseSession(userId: string): Promise<string> {
  await prisma.mcpSseSession.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  const sessionId = crypto.randomUUID()

  await prisma.mcpSseSession.create({
    data: { id: sessionId, userId, expiresAt: expiry() },
  })

  return sessionId
}

export async function sseSessionOwner(sessionId: string): Promise<string | null> {
  const session = await prisma.mcpSseSession.findUnique({
    where: { id: sessionId },
    select: { userId: true, expiresAt: true },
  })

  if (!session || session.expiresAt.getTime() < Date.now()) {
    return null
  }

  return session.userId
}

export async function pushSseMessages(sessionId: string, messages: string[]): Promise<void> {
  if (messages.length === 0) {
    return
  }

  await prisma.$transaction([
    prisma.mcpSseMessage.createMany({
      data: messages.map((payload) => ({ sessionId, payload })),
    }),
    prisma.mcpSseSession.updateMany({
      where: { id: sessionId },
      data: { expiresAt: expiry() },
    }),
  ])
}

export async function pullSseMessages(sessionId: string): Promise<string[]> {
  const rows = await prisma.mcpSseMessage.findMany({
    where: { sessionId },
    orderBy: { id: 'asc' },
    select: { id: true, payload: true },
  })

  if (rows.length === 0) {
    return []
  }

  await prisma.mcpSseMessage.deleteMany({
    where: { id: { in: rows.map((row) => row.id) } },
  })

  return rows.map((row) => row.payload)
}

export async function closeSseSession(sessionId: string): Promise<void> {
  // Messages cascade.
  await prisma.mcpSseSession.deleteMany({ where: { id: sessionId } })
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
