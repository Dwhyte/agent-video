export type ChatStreamDoneEvent = {
  conversationId: string
  triggerSessionId?: string | null
  lastEventId?: string
  text: string
  reasoning: string
}

export type ChatToolResultEvent = {
  toolName: string | null
  result: unknown
}

export type ChatStreamHandlers = {
  onDelta: (text: string) => void
  onReasoningDelta?: (text: string) => void
  onReasoningEnd?: () => void
  onToolStart?: (toolName: string | null) => void
  onToolResult?: (payload: ChatToolResultEvent) => void
  onCaption?: (result: Record<string, unknown>) => void
  onDone: (payload: ChatStreamDoneEvent) => void
  onError: (message: string, status?: number) => void
}

function parseSseBlock(block: string): { event: string; data: string; id?: string } | null {
  const lines = block.split('\n')
  let event = 'message'
  let data = ''
  let id: string | undefined

  for (const line of lines) {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      data += line.slice(5).trim()
    } else if (line.startsWith('id:')) {
      id = line.slice(3).trim()
    }
  }

  if (data === '') {
    return null
  }

  return { event, data, id }
}

async function consumeChatSseResponse(
  response: Response,
  handlers: ChatStreamHandlers,
): Promise<void> {
  if (!response.ok) {
    handlers.onError('Chat stream request failed.', response.status)
    return
  }

  const reader = response.body?.getReader()

  if (!reader) {
    handlers.onError('Chat stream returned no body.')
    return
  }

  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()

    if (done) {
      break
    }

    buffer += decoder.decode(value, { stream: true })

    let boundary = buffer.indexOf('\n\n')

    while (boundary !== -1) {
      const block = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      const parsed = parseSseBlock(block)

      if (parsed) {
        try {
          const payload = JSON.parse(parsed.data) as Record<string, unknown>

          if (parsed.event === 'delta' && typeof payload.delta === 'string' && payload.delta !== '') {
            handlers.onDelta(payload.delta)
          } else if (
            parsed.event === 'reasoning'
            && typeof payload.delta === 'string'
            && payload.delta !== ''
          ) {
            handlers.onReasoningDelta?.(payload.delta)
          } else if (parsed.event === 'reasoning-end') {
            handlers.onReasoningEnd?.()
          } else if (parsed.event === 'tool-start') {
            handlers.onToolStart?.(
              typeof payload.toolName === 'string' ? payload.toolName : null,
            )
          } else if (parsed.event === 'tool-result') {
            handlers.onToolResult?.({
              toolName:
                typeof payload.toolName === 'string' ? payload.toolName : null,
              result: payload.result,
            })
          } else if (parsed.event === 'caption') {
            handlers.onCaption?.(payload)
          } else if (parsed.event === 'done') {
            handlers.onDone({
              conversationId: String(payload.conversationId ?? ''),
              triggerSessionId:
                typeof payload.triggerSessionId === 'string'
                  ? payload.triggerSessionId
                  : null,
              lastEventId:
                typeof payload.lastEventId === 'string'
                  ? payload.lastEventId
                  : parsed.id,
              text: typeof payload.text === 'string' ? payload.text : '',
              reasoning:
                typeof payload.reasoning === 'string' ? payload.reasoning : '',
            })
          } else if (parsed.event === 'error') {
            handlers.onError(
              typeof payload.message === 'string'
                ? payload.message
                : 'Chat stream failed.',
            )
          }
        } catch {
          handlers.onError('Could not parse chat stream event.')
        }
      }

      boundary = buffer.indexOf('\n\n')
    }
  }
}

export function useChatStream() {
  const supabase = useSupabaseClient()

  async function readAccessToken(): Promise<string | null> {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  }

  async function sendMessage(
    input: {
      message: string
      conversationId?: string | null
      reelId?: string | null
      lastEventId?: string | null
    },
    handlers: ChatStreamHandlers,
    options?: { signal?: AbortSignal },
  ): Promise<void> {
    const accessToken = await readAccessToken()

    if (!accessToken) {
      handlers.onError('Sign in to use chat.', 401)
      return
    }

    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(input.lastEventId ? { 'Last-Event-ID': input.lastEventId } : {}),
      },
      body: JSON.stringify({
        message: input.message,
        conversationId: input.conversationId,
        reelId: input.reelId,
      }),
      signal: options?.signal,
    })

    await consumeChatSseResponse(response, handlers)
  }

  async function resumeStream(
    input: {
      conversationId: string
      lastEventId?: string | null
    },
    handlers: ChatStreamHandlers,
    options?: { signal?: AbortSignal },
  ): Promise<void> {
    const accessToken = await readAccessToken()

    if (!accessToken) {
      handlers.onError('Sign in to use chat.', 401)
      return
    }

    const params = new URLSearchParams({ conversationId: input.conversationId })
    const response = await fetch(`/api/chat/stream?${params.toString()}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(input.lastEventId ? { 'Last-Event-ID': input.lastEventId } : {}),
      },
      signal: options?.signal,
    })

    await consumeChatSseResponse(response, handlers)
  }

  return {
    sendMessage,
    resumeStream,
  }
}
