import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ reel: { findFirst: vi.fn() }, conversation: { findFirst: vi.fn(), upsert: vi.fn(), create: vi.fn(), update: vi.fn() }, message: { findMany: vi.fn(), create: vi.fn() }, generate: vi.fn(), transaction: vi.fn() }))
vi.mock('../../lib/prisma', () => ({ prisma: { reel: mocks.reel, agentConversation: mocks.conversation, agentConversationMessage: mocks.message, $transaction: mocks.transaction } }))
vi.mock('ai', () => ({ generateText: mocks.generate }))
vi.mock('@ai-sdk/anthropic', () => ({ anthropic: (model: string) => model }))
afterEach(() => vi.unstubAllEnvs())
import { loadReelChatHistory, sendChatMessage, CHAT_INSTRUCTIONS } from './chatAgent'
beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('ANTHROPIC_API_KEY', 'test-only')
  mocks.reel.findFirst.mockResolvedValue({ id: 'reel' })
  mocks.conversation.upsert.mockResolvedValue({ id: 'conversation', reelId: 'reel' })
  mocks.message.findMany.mockResolvedValue([])
  mocks.generate.mockResolvedValue({ text: 'A useful reply' })
})
it('rejects another user’s reel before reading messages or calling the model', async () => {
  mocks.reel.findFirst.mockResolvedValue(null)
  await expect(loadReelChatHistory('user', 'foreign-reel')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  expect(mocks.message.findMany).not.toHaveBeenCalled()
  expect(mocks.generate).not.toHaveBeenCalled()
})
it('rejects another user’s conversation and mismatched reel context', async () => {
  mocks.conversation.findFirst.mockResolvedValue(null)
  await expect(sendChatMessage('user', { message: 'Hi', conversationId: 'foreign' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  mocks.conversation.findFirst.mockResolvedValue({ id: 'conversation', reelId: 'different-reel' })
  await expect(sendChatMessage('user', { message: 'Hi', conversationId: 'conversation', reelId: 'reel' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  expect(mocks.generate).not.toHaveBeenCalled()
})
it('returns chat history without synthetic editor briefings', async () => {
  expect(await loadReelChatHistory('user', 'reel')).toEqual({ conversationId: 'conversation', messages: [] })
  expect(mocks.message.create).not.toHaveBeenCalled()
})
it('keeps the Laravel conversational behavior without edit tools or Trigger sessions', async () => {
  mocks.message.findMany.mockResolvedValue([{ role: 'user', content: 'Hi' }])
  expect(await sendChatMessage('user', { message: ' Hi ', reelId: 'reel' })).toEqual({ conversationId: 'conversation', text: 'A useful reply' })
  expect(mocks.generate).toHaveBeenCalledWith({ model: 'claude-sonnet-4-6', system: CHAT_INSTRUCTIONS, messages: [{ role: 'user', content: 'Hi' }] })
  expect(mocks.transaction).toHaveBeenCalled()
})
it('does not persist a fake assistant reply when generation fails', async () => {
  mocks.generate.mockRejectedValue(new Error('Provider unavailable'))
  await expect(sendChatMessage('user', { message: 'Hi', reelId: 'reel' })).rejects.toMatchObject({ code: 'FAILED_PRECONDITION' })
  expect(mocks.message.create).toHaveBeenCalledTimes(1)
  expect(mocks.transaction).not.toHaveBeenCalled()
})
