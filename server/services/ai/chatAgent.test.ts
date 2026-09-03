import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('ai', () => ({
  generateText: vi.fn(),
}))

vi.mock('@ai-sdk/anthropic', () => ({
  anthropic: vi.fn(() => 'mock-model'),
}))

const prismaMock = vi.hoisted(() => ({
  conversation: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  conversationMessage: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
  reel: {
    findFirst: vi.fn(),
  },
}))

vi.mock('../../lib/prisma', () => ({
  prisma: prismaMock,
}))

import { generateText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'

import { sendChatMessage } from './chatAgent'

describe('sendChatMessage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    delete process.env.ANTHROPIC_API_KEY
  })

  it('returns stub reply when API key is missing', async () => {
    prismaMock.conversation.create.mockResolvedValue({ id: 'conv-1' })
    prismaMock.conversationMessage.create.mockResolvedValue({})
    prismaMock.conversationMessage.findMany.mockResolvedValue([
      { role: 'user', content: 'Hi' },
    ])
    prismaMock.conversation.update.mockResolvedValue({})

    const result = await sendChatMessage('user-1', { message: 'Hi' })

    expect(result.conversationId).toBe('conv-1')
    expect(result.text).toContain('API key')
    expect(generateText).not.toHaveBeenCalled()
  })

  it('rejects unknown conversation ownership', async () => {
    prismaMock.conversation.findFirst.mockResolvedValue(null)

    await expect(
      sendChatMessage('user-1', {
        message: 'Hi',
        conversationId: 'conv-other',
      }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('calls generateText when API key is configured', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    prismaMock.conversation.findFirst.mockResolvedValue({ id: 'conv-1' })
    prismaMock.conversationMessage.create.mockResolvedValue({})
    prismaMock.conversationMessage.findMany.mockResolvedValue([
      { role: 'user', content: 'Hi' },
    ])
    prismaMock.conversation.update.mockResolvedValue({})
    vi.mocked(generateText).mockResolvedValue({ text: 'Hello from agent.' } as never)

    const result = await sendChatMessage('user-1', {
      message: 'Hi',
      conversationId: 'conv-1',
    })

    expect(anthropic).toHaveBeenCalledWith('claude-haiku-4-5')
    expect(generateText).toHaveBeenCalled()
    expect(result.text).toBe('Hello from agent.')
  })

  it('returns a fallback reply when generateText fails', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    prismaMock.conversation.findFirst.mockResolvedValue({ id: 'conv-1' })
    prismaMock.conversationMessage.create.mockResolvedValue({})
    prismaMock.conversationMessage.findMany.mockResolvedValue([
      { role: 'user', content: 'Hi' },
    ])
    prismaMock.conversation.update.mockResolvedValue({})
    vi.mocked(generateText).mockRejectedValue(new Error('model: claude-3-5-haiku-latest'))

    const result = await sendChatMessage('user-1', {
      message: 'Hi',
      conversationId: 'conv-1',
    })

    expect(result.text).toContain('could not generate a reply')
  })

  it('includes reel context in the system prompt when reelId is set', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key'
    prismaMock.conversation.create.mockResolvedValue({ id: 'conv-1' })
    prismaMock.conversationMessage.create.mockResolvedValue({})
    prismaMock.conversationMessage.findMany.mockResolvedValue([
      { role: 'user', content: 'any information about this reel?' },
    ])
    prismaMock.conversation.update.mockResolvedValue({})
    prismaMock.reel.findFirst.mockResolvedValue({
      name: 'Beach edit',
      status: 'ready',
      prompt: 'Keep it punchy',
      tags: ['travel'],
      versions: [{ versionNumber: 1, renderStale: false, _count: { pins: 0 } }],
      _count: { sourceClips: 2, assets: 1 },
    })
    vi.mocked(generateText).mockResolvedValue({ text: 'This reel is ready.' } as never)

    await sendChatMessage('user-1', {
      message: 'any information about this reel?',
      reelId: 'reel-1',
    })

    expect(prismaMock.reel.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'reel-1', userId: 'user-1' },
      }),
    )
    expect(generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining('Beach edit'),
      }),
    )
  })
})
