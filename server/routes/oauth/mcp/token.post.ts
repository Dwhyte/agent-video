import { exchangeOauthToken } from '../../../services/mcp/oauthExchange'

export default defineEventHandler(async (event) => {
  const body = await readBody<Record<string, unknown>>(event)
  const input: Record<string, string | undefined> = {}

  if (body && typeof body === 'object') {
    for (const [key, value] of Object.entries(body)) {
      if (typeof value === 'string') {
        input[key] = value
      }
    }
  }

  const result = await exchangeOauthToken(input, useRuntimeConfig().mcpOauthClientId)

  if (!result.ok) {
    setResponseStatus(event, result.status)

    return { error: result.error }
  }

  return result.body
})
