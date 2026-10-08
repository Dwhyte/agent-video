const PRESIGNED_MARKER = 'X-Amz-Signature'

export function sanitizeAgentCallPayload(payload: unknown): Record<string, unknown> {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      summary: typeof payload === 'string' || typeof payload === 'number' || typeof payload === 'boolean'
        ? String(payload)
        : 'non-array',
    }
  }

  const sanitized: Record<string, unknown> = { ...payload }

  if (typeof sanitized.url === 'string') {
    delete sanitized.url
    sanitized.has_url = true
  }

  if (typeof sanitized.text === 'string' && sanitized.text.includes(PRESIGNED_MARKER)) {
    sanitized.text = '[redacted: contains presigned url]'
  }

  return sanitized
}
