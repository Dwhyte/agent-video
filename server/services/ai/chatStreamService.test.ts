import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { H3Event } from 'h3'

vi.mock('h3', () => ({
  getHeader: vi.fn(),
  readBody: vi.fn(),
  setResponseHeader: vi.fn(),
  setResponseStatus: vi.fn(),
  getQuery: vi.fn(() => ({})),
}))

vi.mock('../../lib/sessionFromRequest', () => ({
  getAuthFromEvent: vi.fn(),
}))

vi.mock('./chatAgent', () => ({
  ensureConversation: vi.fn(),
  isChatStreamAvailable: vi.fn(() => true),
  persistUserChatTurn: vi.fn(),
  loadLatestAssistantTurn: vi.fn(),
  setConversationLastEventId: vi.fn(),
  setConversationTriggerSessionId: vi.fn(),
}))

vi.mock('@trigger.dev/sdk/chat', () => ({
  AgentChat: vi.fn(),
}))

vi.mock('@trigger.dev/sdk/v3', () => ({
  sessions: {
    retrieve: vi.fn(),
  },
  runs: {
    cancel: vi.fn(),
  },
}))

import { getAuthFromEvent } from '../../lib/sessionFromRequest'
import { handleChatStreamPost } from './chatStreamService'

describe('handleChatStreamPost', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 without bearer auth', async () => {
    vi.mocked(getAuthFromEvent).mockResolvedValue(null)

    const response = await handleChatStreamPost({} as H3Event)

    expect(response.status).toBe(401)
  })
})
