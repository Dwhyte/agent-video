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
  legacyReel: {
    findFirst: vi.fn(),
  },
}))

vi.mock('../../lib/prisma', () => ({
  prisma: prismaMock,
}))

vi.mock('../signature/resolveSignatureBook', () => ({
  signatureLabelForReel: vi.fn(async () => 'Punchy travel'),
}))

vi.mock('./reelChatIntro', () => ({
  buildReelIntroMessage: vi.fn(() => 'Intro message'),
  buildReelIntroParts: vi.fn(() => [
    {
      type: 'briefing',
      clips: 2,
      signatureBook: 'Bold gold',
      maxLength: '0:30',
    },
  ]),
  loadReelFootageSummary: vi.fn(async () => ({
    clipCount: 2,
    totalSeconds: 30,
    name: 'Test reel',
  })),
}))

import { generateText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'

import {
  buildAssistantPartsFromUIMessage,
  loadReelChatHistory,
  loadReelContext,
  sendChatMessage,
} from './chatAgent'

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

    expect(anthropic).toHaveBeenCalledWith('claude-sonnet-4-6')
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
    prismaMock.conversation.findFirst.mockResolvedValue(null)
    prismaMock.conversation.create.mockResolvedValue({ id: 'conv-1' })
    prismaMock.conversationMessage.create.mockResolvedValue({})
    prismaMock.conversationMessage.findMany.mockResolvedValue([
      { role: 'user', content: 'any information about this reel?' },
    ])
    prismaMock.conversation.update.mockResolvedValue({})
    prismaMock.legacyReel.findFirst.mockResolvedValue({
      id: 'reel-1',
      userId: 'user-1',
      name: 'Beach edit',
      status: 'ready',
      prompt: 'Keep it punchy',
      tags: ['travel'],
      versions: [
        {
          versionNumber: 1,
          renderStale: false,
          _count: { pins: 1 },
          pins: [
            {
              actionTag: 'trim',
              timestampStart: 12.5,
              note: 'Tighten opener',
            },
          ],
        },
      ],
      _count: { sourceClips: 2, assets: 1 },
      runs: [{ resolvedSignatureId: 'sig-1' }],
    })
    vi.mocked(generateText).mockResolvedValue({ text: 'This reel is ready.' } as never)

    await sendChatMessage('user-1', {
      message: 'any information about this reel?',
      reelId: 'reel-1',
    })

    expect(prismaMock.legacyReel.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'reel-1', userId: 'user-1', deletedAt: null },
      }),
    )
    expect(generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining('Signature: Punchy travel'),
      }),
    )
  })

  it('includes open pin lines in reel context', async () => {
    prismaMock.legacyReel.findFirst.mockResolvedValue({
      id: 'reel-1',
      userId: 'user-1',
      name: 'Beach edit',
      status: 'ready',
      prompt: null,
      tags: [],
      versions: [
        {
          versionNumber: 2,
          renderStale: true,
          _count: { pins: 1 },
          pins: [
            {
              actionTag: 'caption_edit',
              timestampStart: 4.2,
              note: 'Shorter hook',
            },
          ],
        },
      ],
      _count: { sourceClips: 1, assets: 0 },
      runs: [],
    })

    const context = await loadReelContext('user-1', 'reel-1')

    expect(context).toContain('Open pins:')
    expect(context).toContain('caption_edit @ 4.20s — Shorter hook')
  })

  it('reuses the existing reel conversation instead of forking', async () => {
    prismaMock.conversation.findFirst.mockResolvedValue({
      id: 'conv-reel',
      triggerSessionId: 'session-1',
    })
    prismaMock.conversationMessage.create.mockResolvedValue({})
    prismaMock.conversationMessage.findMany.mockResolvedValue([
      { role: 'user', content: 'Hello again' },
    ])
    prismaMock.conversation.update.mockResolvedValue({})

    const result = await sendChatMessage('user-1', {
      message: 'Hello again',
      reelId: 'reel-1',
    })

    expect(result.conversationId).toBe('conv-reel')
    expect(prismaMock.conversation.create).not.toHaveBeenCalled()
  })
})

describe('loadReelChatHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns the reel thread for the owner', async () => {
    prismaMock.conversation.findFirst.mockResolvedValue({
      id: 'conv-1',
      triggerSessionId: 'session-1',
      lastEventId: 'evt-9',
    })
    prismaMock.conversationMessage.findMany.mockResolvedValue([
      {
        id: 'msg-1',
        role: 'user',
        content: 'Tell me about this reel',
        reasoning: null,
        parts: null,
        createdAt: new Date('2026-09-03T22:00:00.000Z'),
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content: 'This reel is ready.',
        reasoning: 'Checking the current version first.',
        parts: null,
        createdAt: new Date('2026-09-03T22:00:01.000Z'),
      },
    ])

    const history = await loadReelChatHistory('user-1', 'reel-1')

    expect(history).toMatchObject({
      conversationId: 'conv-1',
      triggerSessionId: 'session-1',
      lastEventId: 'evt-9',
    })
    expect(history.messages).toHaveLength(2)
    expect(history.messages[1]?.role).toBe('assistant')
    expect(history.messages[1]?.reasoning).toBe('Checking the current version first.')
  })

  it('seeds an intro message when the thread is empty', async () => {
    prismaMock.conversation.findFirst.mockResolvedValue({
      id: 'conv-1',
      triggerSessionId: null,
      lastEventId: null,
    })
    prismaMock.conversationMessage.findMany.mockResolvedValue([])
    prismaMock.conversationMessage.create.mockResolvedValue({
      id: 'intro-1',
      role: 'assistant',
      content: 'Intro message',
      reasoning: null,
      parts: [
        {
          type: 'briefing',
          clips: 2,
          signatureBook: 'Bold gold',
          maxLength: '0:30',
        },
      ],
      createdAt: new Date('2026-09-03T22:00:00.000Z'),
    })

    const history = await loadReelChatHistory('user-1', 'reel-1')

    expect(prismaMock.conversationMessage.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          parts: [
            {
              type: 'briefing',
              clips: 2,
              signatureBook: 'Bold gold',
              maxLength: '0:30',
            },
          ],
        }),
      }),
    )
    expect(history.messages).toHaveLength(1)
    expect(history.messages[0]?.content).toBe('Intro message')
  })
})

describe('buildAssistantPartsFromUIMessage', () => {
  it('builds caption preview and version parts from addCaption tool output', () => {
    const parts = buildAssistantPartsFromUIMessage({
      parts: [
        {
          type: 'tool-invocation',
          toolName: 'addCaption',
          output: {
            ok: true,
            type: 'caption_added',
            caption: {
              id: 'cap-1',
              text: 'Hello',
              start: 1,
            },
            versionNumber: 2,
            versionId: 'ver-2',
          },
        },
      ],
    })

    expect(parts).toEqual([
      {
        type: 'caption_preview',
        captionId: 'cap-1',
        text: 'Hello',
        start: 1,
      },
      {
        type: 'version',
        versionNumber: 2,
        versionId: 'ver-2',
      },
    ])
  })
})
