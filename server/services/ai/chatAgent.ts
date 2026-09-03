import { generateText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'

import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'

const CHAT_MODEL = 'claude-haiku-4-5'
const CHAT_INSTRUCTIONS = `You are a helpful assistant for reel editing.

Write replies in clean Markdown that is easy to scan:
- Open with one short sentence.
- Use ## headings only when they group a real section.
- Prefer short bullet lists (- item) over long paragraphs.
- Bold key terms with **double asterisks**.
- Close with one short line when it helps the reader act next.
- Do not produce a single wall of text.`

const STUB_REPLY =
  'I can help with reel edits once the assistant API key is configured. Ask about pacing, captions, or structure in the meantime.'

const LLM_UNAVAILABLE_REPLY =
  'I could not generate a reply just now. Try asking again in a moment.'

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

function isLlmConfigured(): boolean {
  return Boolean(readEnv('ANTHROPIC_API_KEY'))
}

async function loadReelContext(
  userId: string,
  reelId: string,
): Promise<string | null> {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, userId },
    select: {
      name: true,
      status: true,
      prompt: true,
      tags: true,
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
        select: {
          versionNumber: true,
          renderStale: true,
          _count: { select: { pins: true } },
        },
      },
      _count: {
        select: { sourceClips: true, assets: true },
      },
    },
  })

  if (!reel) {
    return null
  }

  const latest = reel.versions[0]
  const lines = [
    `Name: ${reel.name?.trim() || 'Untitled reel'}`,
    `Status: ${reel.status}`,
    `Source clips: ${reel._count.sourceClips}`,
    `Assets: ${reel._count.assets}`,
  ]

  if (latest) {
    lines.push(`Latest version: v${latest.versionNumber}`)
    lines.push(`Pins on latest version: ${latest._count.pins}`)
    lines.push(`Render stale: ${latest.renderStale ? 'yes' : 'no'}`)
  } else {
    lines.push('Latest version: none yet')
  }

  if (reel.prompt?.trim()) {
    lines.push(`User prompt: ${reel.prompt.trim()}`)
  }

  if (reel.tags.length > 0) {
    lines.push(`Tags: ${reel.tags.join(', ')}`)
  }

  return lines.join('\n')
}

export type ChatSendResult = {
  conversationId: string
  text: string
}

export async function sendChatMessage(
  userId: string,
  input: {
    message: string
    conversationId?: string | null
    reelId?: string
  },
): Promise<ChatSendResult> {
  const trimmedMessage = input.message.trim()

  if (trimmedMessage === '') {
    throw new ServiceError('BAD_USER_INPUT', 'Enter a message.')
  }

  let conversationId = input.conversationId ?? null

  if (conversationId) {
    const owned = await prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    })

    if (!owned) {
      throw new ServiceError(
        'NOT_FOUND',
        'This conversation could not be continued.',
      )
    }
  } else {
    const created = await prisma.conversation.create({
      data: {
        userId,
        reelId: input.reelId ?? null,
      },
    })
    conversationId = created.id
  }

  await prisma.conversationMessage.create({
    data: {
      conversationId,
      role: 'user',
      content: trimmedMessage,
    },
  })

  const priorMessages = await prisma.conversationMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'asc' },
  })

  let assistantText = STUB_REPLY

  if (isLlmConfigured()) {
    const modelMessages = priorMessages.map((message) => ({
      role: message.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      content: message.content,
    }))

    const reelContext = input.reelId
      ? await loadReelContext(userId, input.reelId)
      : null
    const system = reelContext
      ? `${CHAT_INSTRUCTIONS}\n\nThe user is viewing this reel:\n${reelContext}`
      : CHAT_INSTRUCTIONS

    try {
      const result = await generateText({
        model: anthropic(CHAT_MODEL),
        system,
        messages: modelMessages,
      })

      assistantText = result.text.trim() || STUB_REPLY
    } catch (error) {
      console.error('[chat] generateText failed', error)
      assistantText = LLM_UNAVAILABLE_REPLY
    }
  }

  await prisma.conversationMessage.create({
    data: {
      conversationId,
      role: 'assistant',
      content: assistantText,
    },
  })

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  })

  return {
    conversationId,
    text: assistantText,
  }
}
