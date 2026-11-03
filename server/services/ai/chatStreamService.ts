import { runs, sessions } from '@trigger.dev/sdk/v3'
import { AgentChat } from '@trigger.dev/sdk/chat'
import type { H3Event } from 'h3'
import { getHeader, readBody, setResponseHeader, setResponseStatus } from 'h3'

import { prisma } from '../../lib/prisma'
import {
  ensureConversation,
  isChatStreamAvailable,
  loadLatestAssistantTurn,
  persistUserChatTurn,
  setConversationLastEventId,
  setConversationTriggerSessionId,
} from './chatAgent'
import { getAuthFromEvent } from '../../lib/sessionFromRequest'
import { ServiceError } from '../../lib/ServiceError'

import type { reelChatAgent } from '../../trigger/reelChatAgent'

const REEL_CHAT_AGENT_ID = 'reel-chat-agent'

/** Bump when chat agent tools change so pinned runs recycle onto the new worker. */
const CHAT_AGENT_WORKER_EPOCH = 'caption-bind-v2'
const recycledEpochByConversation = new Map<string, string>()

async function recyclePinnedChatRun(conversationId: string): Promise<void> {
  if (recycledEpochByConversation.get(conversationId) === CHAT_AGENT_WORKER_EPOCH) {
    return
  }

  recycledEpochByConversation.set(conversationId, CHAT_AGENT_WORKER_EPOCH)

  try {
    const session = (await sessions.retrieve(conversationId)) as {
      currentRunId?: string | null
    }
    const runId =
      typeof session.currentRunId === 'string' ? session.currentRunId : null

    if (!runId) {
      return
    }

    await runs.cancel(runId)
  } catch (error) {
    console.warn('[chat-stream] unable to recycle pinned chat run', error)
  }
}

export type ChatStreamRequestBody = {
  message?: string
  conversationId?: string | null
  reelId?: string | null
}

function readLastEventId(event: H3Event): string | undefined {
  const header = getHeader(event, 'last-event-id') ?? getHeader(event, 'Last-Event-ID')

  return typeof header === 'string' && header.trim() !== '' ? header.trim() : undefined
}

async function readConversationTriggerSessionId(
  conversationId: string,
): Promise<string | null> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { triggerSessionId: true },
  })

  return conversation?.triggerSessionId ?? null
}

async function assertReelAccessible(
  userId: string,
  reelId?: string | null,
): Promise<void> {
  if (!reelId) {
    return
  }

  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
    select: { id: true },
  })

  if (!reel) {
    throw new ServiceError('NOT_FOUND', 'Reel not found.')
  }
}

function chunkText(chunk: { delta?: unknown; text?: unknown }): string {
  if (typeof chunk.delta === 'string' && chunk.delta !== '') {
    return chunk.delta
  }

  if (typeof chunk.text === 'string' && chunk.text !== '') {
    return chunk.text
  }

  return ''
}

function readChunkToolName(chunk: {
  toolName?: unknown
  tool?: unknown
}): string | null {
  if (typeof chunk.toolName === 'string' && chunk.toolName !== '') {
    return chunk.toolName
  }

  if (typeof chunk.tool === 'string' && chunk.tool !== '') {
    return chunk.tool
  }

  return null
}

function enqueueChatChunk(
  controller: ReadableStreamDefaultController<Uint8Array>,
  encoder: TextEncoder,
  chunk: {
    type?: string
    delta?: unknown
    text?: unknown
    toolName?: unknown
    tool?: unknown
    result?: unknown
    output?: unknown
  },
  lastEventId: string | undefined,
  acc: { text: string; reasoning: string },
): void {
  const delta = chunkText(chunk)

  if (chunk.type === 'text-delta' && delta !== '') {
    acc.text += delta
    controller.enqueue(
      encoder.encode(encodeSse('delta', { delta }, lastEventId)),
    )
    return
  }

  if (
    (chunk.type === 'reasoning-delta' || chunk.type === 'reasoning')
    && delta !== ''
  ) {
    acc.reasoning += delta
    controller.enqueue(
      encoder.encode(encodeSse('reasoning', { delta }, lastEventId)),
    )
    return
  }

  if (chunk.type === 'reasoning-end') {
    controller.enqueue(encoder.encode(encodeSse('reasoning-end', {}, lastEventId)))
    return
  }

  if (
    chunk.type === 'tool-input-start'
    || chunk.type === 'tool-call'
  ) {
    controller.enqueue(
      encoder.encode(
        encodeSse(
          'tool-start',
          {
            toolName: readChunkToolName(chunk),
          },
          lastEventId,
        ),
      ),
    )
    return
  }

  if (
    chunk.type === 'tool-output-available'
    || chunk.type === 'tool-result'
    || chunk.type === 'tool-output-error'
  ) {
    const result = chunk.result ?? chunk.output
    const toolName = readChunkToolName(chunk)

    controller.enqueue(
      encoder.encode(
        encodeSse(
          'tool-result',
          {
            toolName,
            result,
          },
          lastEventId,
        ),
      ),
    )

    if (
      result
      && typeof result === 'object'
      && (result as { type?: unknown }).type === 'caption_added'
    ) {
      controller.enqueue(
        encoder.encode(encodeSse('caption', result, lastEventId)),
      )
    }
  }
}

function encodeSse(event: string, data: unknown, id?: string): string {
  const lines = [
    ...(id ? [`id: ${id}`] : []),
    `event: ${event}`,
    `data: ${JSON.stringify(data)}`,
    '',
    '',
  ]

  return lines.join('\n')
}

async function captureTriggerSessionId(conversationId: string): Promise<string | null> {
  try {
    const session = await sessions.retrieve(conversationId)
    const sessionId = session.id?.trim()

    if (sessionId) {
      await setConversationTriggerSessionId(conversationId, sessionId)
      return sessionId
    }
  } catch (error) {
    console.warn('[chat-stream] unable to capture trigger session id', error)
  }

  return null
}

function createAgentChat(input: {
  conversationId: string
  userId: string
  reelId?: string | null
  lastEventId?: string
  existingSession?: boolean
  onTurnComplete?: (lastEventId?: string) => void | Promise<void>
}): AgentChat<typeof reelChatAgent> {
  const attachSession = Boolean(input.existingSession || input.lastEventId)

  return new AgentChat<typeof reelChatAgent>({
    agent: REEL_CHAT_AGENT_ID,
    id: input.conversationId,
    streamTimeoutSeconds: 240,
    clientData: {
      userId: input.userId,
      reelId: input.reelId ?? undefined,
      conversationId: input.conversationId,
    },
    session: attachSession ? { lastEventId: input.lastEventId } : undefined,
    onTurnComplete: ({ lastEventId }) => input.onTurnComplete?.(lastEventId),
  })
}

async function advanceSessionCursor(
  agentChat: AgentChat<typeof reelChatAgent>,
): Promise<string | undefined> {
  await agentChat.preload()
  return catchUpSessionCursor(agentChat)
}

async function catchUpSessionCursor(
  agentChat: AgentChat<typeof reelChatAgent>,
): Promise<string | undefined> {
  const resumed = await agentChat.reconnect()

  if (!resumed) {
    return agentChat.session.lastEventId
  }

  const reader = resumed.getReader()

  try {
    while (true) {
      const { done } = await reader.read()

      if (done) {
        break
      }
    }
  } finally {
    reader.releaseLock()
  }

  return agentChat.session.lastEventId
}

export async function handleChatStreamPost(event: H3Event): Promise<Response> {
  const auth = await getAuthFromEvent(event)

  if (!auth) {
    setResponseStatus(event, 401)
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!isChatStreamAvailable()) {
    setResponseStatus(event, 503)
    return new Response(JSON.stringify({ error: 'Chat stream unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const body = await readBody<ChatStreamRequestBody>(event)
  const message = body.message?.trim() ?? ''

  if (message === '') {
    setResponseStatus(event, 400)
    return new Response(JSON.stringify({ error: 'Message is required.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let conversation

  try {
    await assertReelAccessible(auth.userId, body.reelId)
    conversation = await ensureConversation(auth.userId, {
      conversationId: body.conversationId,
      reelId: body.reelId,
    })
  } catch (error) {
    if (error instanceof ServiceError && error.code === 'NOT_FOUND') {
      setResponseStatus(event, 404)
      return new Response(JSON.stringify({ error: error.message }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    throw error
  }

  await persistUserChatTurn(conversation.id, message)
  await recyclePinnedChatRun(conversation.id)

  const lastEventId =
    readLastEventId(event) ?? conversation.lastEventId ?? undefined
  let completedLastEventId = lastEventId
  const existingSession = Boolean(conversation.triggerSessionId || lastEventId)

  const agentChat = createAgentChat({
    conversationId: conversation.id,
    userId: auth.userId,
    reelId: body.reelId,
    lastEventId,
    existingSession,
    onTurnComplete: (nextLastEventId) => {
      completedLastEventId = nextLastEventId ?? completedLastEventId
    },
  })

  const encoder = new TextEncoder()
  const acc = { text: '', reasoning: '' }
  let triggerSessionId: string | null = null

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        triggerSessionId = await captureTriggerSessionId(conversation.id)

        controller.enqueue(
          encoder.encode(
            encodeSse('start', { conversationId: conversation.id }),
          ),
        )

        if (existingSession) {
          const caughtUp = await advanceSessionCursor(agentChat)

          if (caughtUp) {
            completedLastEventId = caughtUp
            await setConversationLastEventId(conversation.id, caughtUp)
          }
        }

        const chatStream = await agentChat.sendMessage(message, {
          abortSignal: event.node.req.socket.destroyed
            ? AbortSignal.abort()
            : undefined,
        })

        for await (const chunk of chatStream) {
          enqueueChatChunk(
            controller,
            encoder,
            chunk,
            agentChat.session.lastEventId,
            acc,
          )
        }

        if (acc.text === '') {
          const persisted = await loadLatestAssistantTurn(conversation.id)

          if (persisted?.content) {
            acc.text = persisted.content
            acc.reasoning = persisted.reasoning ?? acc.reasoning
          }
        }

        const nextLastEventId =
          completedLastEventId ?? agentChat.session.lastEventId

        if (nextLastEventId) {
          await setConversationLastEventId(conversation.id, nextLastEventId)
        }

        controller.enqueue(
          encoder.encode(
            encodeSse('done', {
              conversationId: conversation.id,
              triggerSessionId:
                triggerSessionId
                ?? (await readConversationTriggerSessionId(conversation.id)),
              lastEventId: nextLastEventId,
              text: acc.text,
              reasoning: acc.reasoning,
            }),
          ),
        )
        controller.close()
      } catch (error) {
        console.error('[chat-stream] POST failed', error)
        controller.enqueue(
          encoder.encode(
            encodeSse('error', {
              message: 'Chat stream failed.',
            }),
          ),
        )
        controller.close()
      }
    },
  })

  setResponseHeader(event, 'Content-Type', 'text/event-stream; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'no-cache, no-transform')
  setResponseHeader(event, 'Connection', 'keep-alive')

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}

export async function handleChatStreamGet(event: H3Event): Promise<Response> {
  const auth = await getAuthFromEvent(event)

  if (!auth) {
    setResponseStatus(event, 401)
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!isChatStreamAvailable()) {
    setResponseStatus(event, 503)
    return new Response(JSON.stringify({ error: 'Chat stream unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const query = getQuery(event)
  const conversationId =
    typeof query.conversationId === 'string' ? query.conversationId : null

  if (!conversationId) {
    setResponseStatus(event, 400)
    return new Response(JSON.stringify({ error: 'conversationId is required.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const owned = await ensureConversation(auth.userId, { conversationId })

  const lastEventId =
    readLastEventId(event) ?? owned.lastEventId ?? undefined
  let completedLastEventId = lastEventId

  const agentChat = createAgentChat({
    conversationId,
    userId: auth.userId,
    lastEventId,
    existingSession: true,
    onTurnComplete: (nextLastEventId) => {
      completedLastEventId = nextLastEventId ?? completedLastEventId
    },
  })

  const encoder = new TextEncoder()
  const acc = { text: '', reasoning: '' }
  const triggerSessionId =
    owned.triggerSessionId ?? (await readConversationTriggerSessionId(conversationId))

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const resumed = await agentChat.reconnect()

        if (!resumed) {
          controller.enqueue(
            encoder.encode(
              encodeSse('done', {
                conversationId,
                triggerSessionId,
                lastEventId: completedLastEventId ?? agentChat.session.lastEventId,
                text: acc.text,
                reasoning: acc.reasoning,
              }),
            ),
          )
          controller.close()
          return
        }

        const reader = resumed.getReader()

        try {
          while (true) {
            const { done, value } = await reader.read()

            if (done) {
              break
            }

            enqueueChatChunk(
              controller,
              encoder,
              value,
              agentChat.session.lastEventId,
              acc,
            )
          }
        } finally {
          reader.releaseLock()
        }

        if (acc.text === '') {
          const persisted = await loadLatestAssistantTurn(conversationId)

          if (persisted?.content) {
            acc.text = persisted.content
            acc.reasoning = persisted.reasoning ?? acc.reasoning
          }
        }

        controller.enqueue(
          encoder.encode(
            encodeSse('done', {
              conversationId,
              triggerSessionId,
              lastEventId: completedLastEventId ?? agentChat.session.lastEventId,
              text: acc.text,
              reasoning: acc.reasoning,
            }),
          ),
        )
        controller.close()
      } catch (error) {
        console.error('[chat-stream] GET failed', error)
        controller.enqueue(
          encoder.encode(
            encodeSse('error', {
              message: 'Chat stream resume failed.',
            }),
          ),
        )
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}
