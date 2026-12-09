import { attachMcpActor } from '../../services/mcp/actor'
import { readBearerToken } from '../../services/mcp/mcpIdentity'
import { pushSseMessages, sseDataPayloads, sseSessionOwner } from '../../services/mcp/sseSession'

export default defineEventHandler(async (event) => {
  await attachMcpActor(event)
  const actor = event.context.mcpActor as { userId: string }
  const sessionId = getQuery(event).sessionId

  if (typeof sessionId !== 'string' || await sseSessionOwner(sessionId) !== actor.userId) {
    throw createError({ statusCode: 404, message: 'Session was not found.' })
  }

  const raw = await readRawBody(event) ?? ''
  const bearer = readBearerToken(getHeader(event, 'authorization'), typeof getQuery(event).token === 'string' ? getQuery(event).token as string : null)
  // In-process call: on Pages a fetch to our own origin would be another network round trip.
  const response = await event.fetch('/mcp', {
    method: 'POST',
    body: raw,
    headers: {
      authorization: bearer ? `Bearer ${bearer}` : '',
      'content-type': getHeader(event, 'content-type') ?? 'application/json',
      // The SSE client's own Accept describes this 202 reply, not the bridged /mcp call.
      accept: 'application/json, text/event-stream',
    },
  })
  const text = await response.text()
  const payloads = text.includes('data: ') ? sseDataPayloads(text) : (text === '' ? [] : [text])

  await pushSseMessages(sessionId, payloads.filter((payload) => payload !== ''))

  setResponseStatus(event, 202)

  return ''
})
