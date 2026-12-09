import { attachMcpActor } from '../../services/mcp/actor'
import {
  closeSseSession,
  openSseSession,
  pullSseMessages,
  sseCommentFrame,
  sseEndpointFrame,
  sseMessageFrame,
} from '../../services/mcp/sseSession'

const STREAM_MS = 50_000
const POLL_MS = 500

export default defineEventHandler(async (event) => {
  await attachMcpActor(event)
  const actor = event.context.mcpActor as { userId: string }
  const sessionId = await openSseSession(actor.userId)
  const url = getRequestURL(event)
  const token = typeof url.searchParams.get('token') === 'string' ? url.searchParams.get('token') : null
  const messageUrl = new URL('/mcp/message', url.origin)
  messageUrl.searchParams.set('sessionId', sessionId)

  if (token) {
    messageUrl.searchParams.set('token', token)
  }

  setResponseHeaders(event, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (frame: string) => {
        controller.enqueue(encoder.encode(frame))
      }

      send(sseEndpointFrame(messageUrl.toString()))

      const deadline = Date.now() + STREAM_MS

      try {
        while (Date.now() < deadline) {
          for (const message of await pullSseMessages(sessionId)) {
            if (message !== '') {
              send(sseMessageFrame(message))
            }
          }

          send(sseCommentFrame())
          await new Promise((resolve) => {
            setTimeout(resolve, POLL_MS)
          })
        }
      } finally {
        await closeSseSession(sessionId).catch(() => undefined)
        controller.close()
      }
    },
  })

  return sendStream(event, stream)
})
