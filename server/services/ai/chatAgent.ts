import type { LegacyReel as Reel } from '@prisma/client'
import { generateText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'

import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { signatureLabelForReel } from '../signature/resolveSignatureBook'
import {
  buildReelIntroMessage,
  buildReelIntroParts,
  loadReelFootageSummary,
} from './reelChatIntro'

export const CHAT_MODEL = 'claude-sonnet-4-6'

export const CHAT_INSTRUCTIONS = `You are a helpful assistant for reel editing.

Write replies in clean Markdown that is easy to scan:
- Open with one short sentence.
- Use ## headings only when they group a real section.
- Prefer short bullet lists (- item) over long paragraphs.
- Bold key terms with **double asterisks**.
- Close with one short line when it helps the reader act next.
- Do not produce a single wall of text.

When the user asks to add or change on-screen text, call addCaption with the exact words.
Default caption placement is lower third (x: 50, y: 84) unless they specify otherwise.
If they omit a time, use start: 1.0 seconds.
Never pass a reel id or reel name into tools — the open reel is already bound to this chat.

When they ask for a house cut or first pass, call runHouseCut.`

const STUB_REPLY =
  'I can help with reel edits once the assistant API key is configured. Ask about pacing, captions, or structure in the meantime.'

const LLM_UNAVAILABLE_REPLY =
  'I could not generate a reply just now. Try asking again in a moment.'

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

export function isLlmConfigured(): boolean {
  return Boolean(readEnv('ANTHROPIC_API_KEY'))
}

export function isTriggerChatConfigured(): boolean {
  return Boolean(readEnv('TRIGGER_SECRET_KEY') && readEnv('TRIGGER_PROJECT_REF'))
}

export function isChatStreamAvailable(): boolean {
  return isTriggerChatConfigured() && isLlmConfigured()
}

function formatPinLine(input: {
  actionTag: string
  timestampStart: number
  note: string | null
}): string {
  const noteSuffix = input.note?.trim() ? ` — ${input.note.trim()}` : ''

  return `- ${input.actionTag} @ ${input.timestampStart.toFixed(2)}s${noteSuffix}`
}

export async function loadReelContext(
  userId: string,
  reelId: string,
): Promise<string | null> {
  const reel = await prisma.legacyReel.findFirst({
    where: { id: reelId, userId, deletedAt: null },
    select: {
      id: true,
      userId: true,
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
          pins: {
            where: { status: 'open' },
            orderBy: { timestampStart: 'asc' },
            select: {
              actionTag: true,
              timestampStart: true,
              note: true,
            },
          },
        },
      },
      _count: {
        select: { sourceClips: true, assets: true },
      },
      runs: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { resolvedSignatureId: true },
      },
    },
  })

  if (!reel) {
    return null
  }

  const latest = reel.versions[0]
  const signatureLabel = await signatureLabelForReel(
    { id: reel.id, userId: reel.userId, status: reel.status } as unknown as Reel,
    reel.runs[0] ?? null,
  )
  const lines = [
    `Reel id: ${reel.id}`,
    `Name: ${reel.name?.trim() || 'Untitled reel'}`,
    `Status: ${reel.status}`,
    `Source clips: ${reel._count.sourceClips}`,
    `Assets: ${reel._count.assets}`,
    'This reel is already bound to the chat. Tool calls must not pass a reel id or name.',
  ]

  if (signatureLabel) {
    lines.push(`Signature: ${signatureLabel}`)
  }

  if (latest) {
    lines.push(`Latest version: v${latest.versionNumber}`)
    lines.push(`Pins on latest version: ${latest._count.pins}`)
    lines.push(`Render stale: ${latest.renderStale ? 'yes' : 'no'}`)

    if (latest.pins.length > 0) {
      lines.push('Open pins:')
      lines.push(...latest.pins.map((pin) => formatPinLine(pin)))
    } else {
      lines.push('Open pins: none')
    }
  } else {
    lines.push('Latest version: none yet')
    lines.push('Open pins: none')
  }

  if (reel.prompt?.trim()) {
    lines.push(`User prompt: ${reel.prompt.trim()}`)
  }

  if (reel.tags.length > 0) {
    lines.push(`Tags: ${reel.tags.join(', ')}`)
  }

  return lines.join('\n')
}

export async function buildChatSystemPrompt(
  userId: string,
  reelId?: string | null,
): Promise<string> {
  const reelContext = reelId ? await loadReelContext(userId, reelId) : null

  return reelContext
    ? `${CHAT_INSTRUCTIONS}\n\nThe user is viewing this reel:\n${reelContext}`
    : CHAT_INSTRUCTIONS
}

export type ChatMessagePart =
  | { type: 'briefing'; clips: number; signatureBook: string; maxLength: string }
  | { type: 'starter_chips'; chips: string[] }
  | { type: 'tool_progress'; label: string; done?: boolean }
  | { type: 'caption_preview'; captionId: string; text: string; start: number }
  | { type: 'version'; versionNumber: number; versionId: string }

type UIMessagePart = Record<string, unknown>

function readToolResult(part: UIMessagePart): unknown {
  if ('output' in part && part.output != null) {
    return part.output
  }

  if ('result' in part && part.result != null) {
    return part.result
  }

  return null
}

function readToolName(part: UIMessagePart): string | null {
  if (typeof part.toolName === 'string' && part.toolName !== '') {
    return part.toolName
  }

  if (typeof part.type === 'string' && part.type.startsWith('tool-')) {
    return part.type.slice('tool-'.length)
  }

  return null
}

function partsFromToolResult(
  toolName: string | null,
  result: unknown,
): ChatMessagePart[] {
  if (!result || typeof result !== 'object') {
    return []
  }

  const payload = result as Record<string, unknown>

  if (toolName === 'addCaption' && payload.ok === true && payload.type === 'caption_added') {
    const caption = payload.caption as Record<string, unknown> | undefined
    const versionNumber = payload.versionNumber
    const versionId = payload.versionId

    if (
      !caption
      || typeof caption.id !== 'string'
      || typeof caption.text !== 'string'
      || typeof caption.start !== 'number'
      || typeof versionNumber !== 'number'
      || typeof versionId !== 'string'
    ) {
      return []
    }

    return [
      {
        type: 'caption_preview',
        captionId: caption.id,
        text: caption.text,
        start: caption.start,
      },
      {
        type: 'version',
        versionNumber,
        versionId,
      },
    ]
  }

  return []
}

export function buildAssistantPartsFromUIMessage(message: {
  parts?: UIMessagePart[]
}): ChatMessagePart[] {
  const merged: ChatMessagePart[] = []

  for (const part of message.parts ?? []) {
    const type = typeof part.type === 'string' ? part.type : ''

    if (
      type === 'tool-invocation'
      || type === 'tool-result'
      || type.startsWith('tool-')
    ) {
      const toolName = readToolName(part)
      const result = readToolResult(part)
      const next = partsFromToolResult(toolName, result)

      for (const item of next) {
        const exists = merged.some((existing) => {
          if (item.type === 'version' && existing.type === 'version') {
            return existing.versionId === item.versionId
          }

          if (item.type === 'caption_preview' && existing.type === 'caption_preview') {
            return existing.captionId === item.captionId
          }

          return false
        })

        if (!exists) {
          merged.push(item)
        }
      }
    }
  }

  return merged
}

export type ReelChatHistoryMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  reasoning: string | null
  parts: ChatMessagePart[] | null
  createdAt: Date
}

export type ReelChatHistory = {
  conversationId: string
  triggerSessionId: string | null
  lastEventId: string | null
  messages: ReelChatHistoryMessage[]
}

export async function ensureConversation(
  userId: string,
  input: {
    conversationId?: string | null
    reelId?: string | null
  },
): Promise<{
  id: string
  triggerSessionId: string | null
  lastEventId: string | null
}> {
  if (input.conversationId) {
    const owned = await prisma.conversation.findFirst({
      where: { id: input.conversationId, userId },
      select: { id: true, triggerSessionId: true, lastEventId: true },
    })

    if (!owned) {
      throw new ServiceError(
        'NOT_FOUND',
        'This conversation could not be continued.',
      )
    }

    return owned
  }

  if (input.reelId) {
    const existing = await prisma.conversation.findFirst({
      where: { userId, reelId: input.reelId },
      select: { id: true, triggerSessionId: true, lastEventId: true },
    })

    if (existing) {
      return existing
    }
  }

  try {
    return await prisma.conversation.create({
      data: {
        userId,
        reelId: input.reelId ?? null,
      },
      select: { id: true, triggerSessionId: true, lastEventId: true },
    })
  } catch {
    if (!input.reelId) {
      throw new ServiceError('INTERNAL', 'Could not start this conversation.')
    }

    const raced = await prisma.conversation.findFirst({
      where: { userId, reelId: input.reelId },
      select: { id: true, triggerSessionId: true, lastEventId: true },
    })

    if (raced) {
      return raced
    }

    throw new ServiceError('INTERNAL', 'Could not start this conversation.')
  }
}

export async function loadReelChatHistory(
  userId: string,
  reelId: string,
): Promise<ReelChatHistory> {
  const conversation = await ensureConversation(userId, { reelId })

  let messages = await prisma.conversationMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      role: true,
      content: true,
      reasoning: true,
      parts: true,
      createdAt: true,
    },
  })

  if (messages.length === 0) {
    const summary = await loadReelFootageSummary(reelId)
    const intro = buildReelIntroMessage()
    const introParts = buildReelIntroParts({ clipCount: summary.clipCount })
    const created = await prisma.conversationMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'assistant',
        content: intro,
        parts: introParts,
      },
      select: {
        id: true,
        role: true,
        content: true,
        reasoning: true,
        parts: true,
        createdAt: true,
      },
    })

    messages = [created]
  }

  return {
    conversationId: conversation.id,
    triggerSessionId: conversation.triggerSessionId,
    lastEventId: conversation.lastEventId,
    messages: messages.map((message) => ({
      id: message.id,
      role: message.role === 'assistant' ? 'assistant' : 'user',
      content: message.content,
      reasoning: message.role === 'assistant' ? message.reasoning : null,
      parts: Array.isArray(message.parts)
        ? (message.parts as ChatMessagePart[])
        : null,
      createdAt: message.createdAt,
    })),
  }
}

export async function persistUserChatTurn(
  conversationId: string,
  message: string,
): Promise<void> {
  const trimmedMessage = message.trim()

  if (trimmedMessage === '') {
    throw new ServiceError('BAD_USER_INPUT', 'Enter a message.')
  }

  await prisma.conversationMessage.create({
    data: {
      conversationId,
      role: 'user',
      content: trimmedMessage,
    },
  })

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  })
}

export async function loadLatestAssistantTurn(conversationId: string): Promise<{
  content: string
  reasoning: string | null
} | null> {
  return prisma.conversationMessage.findFirst({
    where: { conversationId, role: 'assistant' },
    orderBy: { createdAt: 'desc' },
    select: { content: true, reasoning: true },
  })
}

export async function persistAssistantChatTurn(
  conversationId: string,
  text: string,
  extras?: {
    reasoning?: string | null
    parts?: ChatMessagePart[] | null
  },
): Promise<void> {
  const trimmed = text.trim()

  if (trimmed === '') {
    return
  }

  const reasoning = extras?.reasoning?.trim() || null

  await prisma.conversationMessage.create({
    data: {
      conversationId,
      role: 'assistant',
      content: trimmed,
      reasoning,
      parts: extras?.parts ?? undefined,
    },
  })

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  })
}

export async function setConversationLastEventId(
  conversationId: string,
  lastEventId: string,
): Promise<void> {
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { lastEventId },
  })
}

export async function setConversationTriggerSessionId(
  conversationId: string,
  triggerSessionId: string,
): Promise<void> {
  await prisma.conversation.updateMany({
    where: {
      id: conversationId,
      triggerSessionId: null,
    },
    data: { triggerSessionId },
  })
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

  const conversation = await ensureConversation(userId, {
    conversationId: input.conversationId,
    reelId: input.reelId,
  })

  await persistUserChatTurn(conversation.id, trimmedMessage)

  const priorMessages = await prisma.conversationMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'asc' },
  })

  let assistantText = STUB_REPLY

  if (isLlmConfigured()) {
    const modelMessages = priorMessages.map((message) => ({
      role: message.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      content: message.content,
    }))

    const system = await buildChatSystemPrompt(userId, input.reelId)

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

  await persistAssistantChatTurn(conversation.id, assistantText)

  return {
    conversationId: conversation.id,
    text: assistantText,
  }
}
