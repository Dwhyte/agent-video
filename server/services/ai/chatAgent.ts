import { generateText } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'

export const CHAT_MODEL = 'claude-sonnet-4-6'
export const CHAT_INSTRUCTIONS = `You are a helpful assistant for reel editing.

Write replies in clean Markdown that is easy to scan:
- Open with one short sentence.
- Use ## headings only when they group a real section.
- Prefer short bullet lists (- item) over long paragraphs.
- Bold key terms with **double asterisks**.
- Close with one short line when it helps the reader act next.
- Do not produce a single wall of text.`

async function assertReelOwned(userId: string, reelId: string) {
  const reel = await prisma.reel.findFirst({
    where: { id: reelId, deletedAt: null, project: { userId } },
    select: { id: true },
  })
  if (!reel) throw new ServiceError('NOT_FOUND', 'Reel was not found.')
}

async function ensureConversation(userId: string, input: { conversationId?: string | null; reelId?: string | null; title?: string }) {
  if (input.reelId) await assertReelOwned(userId, input.reelId)
  if (input.conversationId) {
    const conversation = await prisma.agentConversation.findFirst({ where: { id: input.conversationId, userId } })
    if (!conversation || (input.reelId && conversation.reelId !== input.reelId)) {
      throw new ServiceError('NOT_FOUND', 'This conversation could not be continued.')
    }
    if (conversation.reelId) await assertReelOwned(userId, conversation.reelId)
    return conversation
  }
  if (input.reelId) {
    return prisma.agentConversation.upsert({
      where: { userId_reelId: { userId, reelId: input.reelId } },
      create: { userId, reelId: input.reelId, title: input.title ?? 'Reel assistant' },
      update: {},
    })
  }
  return prisma.agentConversation.create({ data: { userId, title: input.title ?? 'Reel assistant' } })
}

export async function loadReelChatHistory(userId: string, reelId: string) {
  const conversation = await ensureConversation(userId, { reelId })
  const messages = await prisma.agentConversationMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, role: true, content: true, createdAt: true },
  })
  return { conversationId: conversation.id, messages }
}

export async function sendChatMessage(userId: string, input: { message: string; conversationId?: string | null; reelId?: string }) {
  const message = input.message.trim()
  if (!message || message.length > 4000) throw new ServiceError('BAD_USER_INPUT', 'Enter a message of up to 4000 characters.')
  const conversation = await ensureConversation(userId, { ...input, title: message.slice(0, 100) })
  if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new ServiceError('FAILED_PRECONDITION', 'The assistant is not configured yet.')
  await prisma.agentConversationMessage.create({ data: { conversationId: conversation.id, role: 'user', content: message } })
  const history = await prisma.agentConversationMessage.findMany({ where: { conversationId: conversation.id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50 })
  let text: string
  try {
    const response = await generateText({
      model: anthropic(CHAT_MODEL), system: CHAT_INSTRUCTIONS,
      messages: history.reverse().map(turn => ({ role: turn.role === 'assistant' ? 'assistant' as const : 'user' as const, content: turn.content })),
    })
    text = response.text.trim()
    if (!text) throw new Error('Empty assistant reply')
  } catch {
    throw new ServiceError('FAILED_PRECONDITION', 'The assistant could not reply. Try again in a moment.')
  }
  await prisma.$transaction([
    prisma.agentConversationMessage.create({ data: { conversationId: conversation.id, role: 'assistant', content: text } }),
    prisma.agentConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } }),
  ])
  return { conversationId: conversation.id, text }
}
