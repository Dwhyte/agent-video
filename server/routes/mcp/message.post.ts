import { attachMcpActor } from '../../services/mcp/actor'
import { readBearerToken } from '../../services/mcp/mcpIdentity'
import { pushSseMessage, sseDataPayloads, sseSessionOwner } from '../../services/mcp/sseSession'

export default defineEventHandler(async (event) => {
  await attachMcpActor(event)
  const actor = event.context.mcpActor as { userId: string }
  const sessionId = getQuery(event).sessionId

  if (typeof sessionId !== 'string' || sseSessionOwner(sessionId) !== actor.userId) {
    throw createError({ statusCode: 404, message: 'Session was not found.' })
  }

  const raw = await readRawBody(event) ?? ''
  const url = getRequestURL(event)
  const bearer = readBearerToken(getHeader(event, 'authorization'), typeof getQuery(event).token === 'string' ? getQuery(event).token as string : null)
  const response = await fetch(new URL('/mcp', url.origin), {
    method: 'POST',
    body: raw,
    headers: {
      authorization: bearer ? `Bearer ${bearer}` : '',
      'content-type': getHeader(event, 'content-type') ?? 'application/json',
      accept: getHeader(event, 'accept') ?? 'application/json, text/event-stream',
    },
  })
  const text = await response.text()
  const payloads = text.includes('data: ') ? sseDataPayloads(text) : (text === '' ? [] : [text])

  for (const payload of payloads) {
    pushSseMessage(sessionId, payload)
  }

  setResponseStatus(event, 202)

  return ''
})
