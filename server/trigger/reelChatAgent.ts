import { chat } from '@trigger.dev/sdk/ai'
import { logger } from '@trigger.dev/sdk'
import { streamText, stepCountIs, tool } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { z } from 'zod'

import {
  buildAssistantPartsFromUIMessage,
  buildChatSystemPrompt,
  CHAT_MODEL,
  CHAT_INSTRUCTIONS,
  loadReelContext,
  persistAssistantChatTurn,
} from '../services/ai/chatAgent'
import { runHouseCut } from '../services/ai/reelChatIntro'
import { addCaptionRevision } from '../services/reels/addCaptionRevision'
import { applyMappedPinRevision } from '../services/reels/applyMappedPinRevision'
import { isServiceError } from '../lib/ServiceError'
import { prisma } from '../lib/prisma'

const clientDataSchema = z.object({
  userId: z.string().uuid(),
  conversationId: z.string().min(1),
  reelId: z.string().min(1).optional(),
})

type ReelChatClientData = z.infer<typeof clientDataSchema>

const reelChatLocal = chat.local<ReelChatClientData>({
  id: 'reel-chat-context',
})

function bindReelChatLocal(clientData?: ReelChatClientData): void {
  if (!clientData) {
    return
  }

  reelChatLocal.userId = clientData.userId
  reelChatLocal.conversationId = clientData.conversationId
  reelChatLocal.reelId = clientData.reelId
}

let turnClientData: ReelChatClientData | null = null

function resolveSessionReel():
  | { ok: true; userId: string; reelId?: string; conversationId: string }
  | { ok: false; error: string } {
  const session = reelChatLocal.get()
  const userId = (turnClientData?.userId || session.userId)?.trim()
  const conversationId = (turnClientData?.conversationId || session.conversationId)?.trim()
  const reelId = (turnClientData?.reelId || session.reelId)?.trim()

  if (!userId || !conversationId) {
    return { ok: false, error: 'Missing reel context.' }
  }

  return { ok: true, userId, reelId, conversationId }
}

async function resolveBoundReelId(session: {
  userId: string
  reelId?: string
  conversationId: string
}): Promise<string | null> {
  if (session.reelId) {
    return session.reelId
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: session.conversationId, userId: session.userId },
    select: { reelId: true },
  })

  return conversation?.reelId ?? null
}

function toolError(error: unknown, fallback: string): { ok: false; error: string } {
  if (isServiceError(error)) {
    return { ok: false, error: error.message }
  }

  if (error instanceof Error && error.message.trim() !== '') {
    return { ok: false, error: error.message }
  }

  return { ok: false, error: fallback }
}

const tools = {
  inspectReel: tool({
    description: 'Return a concise summary of the reel the user is editing.',
    inputSchema: z.object({}),
    execute: async () => {
      const session = resolveSessionReel()

      if (!session.ok) {
        return 'No reel is in context for this chat.'
      }

      const reelId = await resolveBoundReelId(session)

      if (!reelId) {
        return 'No reel is in context for this chat.'
      }

      const contextText = await loadReelContext(session.userId, reelId)

      return contextText ?? 'Reel not found or not accessible.'
    },
  }),
  addCaption: tool({
    description:
      'Add on-screen caption text to the latest reel version at a specific time and position. Uses the reel open in this chat — do not pass a reel id or name.',
    inputSchema: z.object({
      text: z.string().min(1).max(500),
      start: z.number().min(0).optional(),
      duration: z.number().min(0.8).max(30).optional(),
      x: z.number().min(0).max(100).optional(),
      y: z.number().min(0).max(100).optional(),
      fontSize: z.number().min(12).max(200).optional(),
    }),
    execute: async (input) => {
      const session = resolveSessionReel()

      if (!session.ok) {
        return session
      }

      logger.info('addCaption session', {
        userId: session.userId,
        reelId: session.reelId,
        conversationId: session.conversationId,
      })

      try {
        const result = await addCaptionRevision(session.userId, {
          reelId: session.reelId,
          conversationId: session.conversationId,
          text: input.text,
          start: input.start,
          duration: input.duration,
          x: input.x,
          y: input.y,
          fontSize: input.fontSize,
        })

        if (!result.ok) {
          return result
        }

        return {
          ok: true,
          type: 'caption_added',
          caption: result.caption,
          versionNumber: result.versionNumber,
          versionId: result.versionId,
        }
      } catch (error) {
        return toolError(error, 'Could not add the caption.')
      }
    },
  }),
  runHouseCut: tool({
    description:
      'Start the house-style first pass cut for this reel using the SignatureBook profile.',
    inputSchema: z.object({}),
    execute: async () => {
      const session = resolveSessionReel()

      if (!session.ok) {
        return session
      }

      const reelId = await resolveBoundReelId(session)

      if (!reelId) {
        return { ok: false, error: 'Missing reel context.' }
      }

      try {
        const result = await runHouseCut(session.userId, reelId)

        return {
          ok: true,
          type: 'house_cut_started',
          reelId,
          status: result.status,
        }
      } catch (error) {
        return toolError(error, 'Could not start the cut.')
      }
    },
  }),
  applyMappedPin: tool({
    description:
      'Apply a single mapped pin to the latest reel version and create the next revision version when mappable.',
    inputSchema: z.object({
      actionTag: z.enum([
        'trim',
        'retime_speed',
        'caption_edit',
        'transition_swap',
        'add_broll',
        'remove_broll',
      ]),
      timestampStart: z.number().min(0),
      note: z.string().max(500).nullish(),
    }),
    execute: async (input) => {
      const session = resolveSessionReel()

      if (!session.ok) {
        return { ok: false, error: 'Missing chat user context.' }
      }

      const reelId = await resolveBoundReelId(session)

      if (!reelId) {
        return { ok: false, error: 'Missing chat user context.' }
      }

      try {
        const result = await applyMappedPinRevision(session.userId, {
          reelId,
          actionTag: input.actionTag,
          timestampStart: input.timestampStart,
          note: input.note,
        })

        if (result.status === 'unmapped') {
          return {
            ok: true,
            mapped: false,
            reason: result.reason,
          }
        }

        return {
          ok: true,
          mapped: true,
          versionNumber: result.versionNumber,
          versionId: result.versionId,
        }
      } catch (error) {
        return toolError(error, 'Could not apply that pin.')
      }
    },
  }),
}

function textFromUIMessage(message: { parts?: Array<{ type?: string; text?: string }> }): string {
  return (message.parts ?? [])
    .filter((part) => part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text!)
    .join('')
    .trim()
}

function reasoningFromUIMessage(message: { parts?: Array<{ type?: string; text?: string }> }): string {
  return (message.parts ?? [])
    .filter((part) => part.type === 'reasoning' && typeof part.text === 'string')
    .map((part) => part.text!)
    .join('')
    .trim()
}

export const reelChatAgent = chat
  .withClientData({ schema: clientDataSchema })
  .agent({
    id: 'reel-chat-agent',
    idleTimeoutInSeconds: 0,
    tools,
    uiMessageStreamOptions: {
      sendReasoning: true,
    },
    onBoot: async ({ clientData }) => {
      reelChatLocal.init({
        userId: clientData?.userId ?? '',
        conversationId: clientData?.conversationId ?? '',
        reelId: clientData?.reelId,
      })
    },
    onTurnStart: async ({ clientData }) => {
      turnClientData = clientData ?? turnClientData
      bindReelChatLocal(clientData)
    },
    onTurnComplete: async ({ clientData, responseMessage }) => {
      const conversationId = clientData?.conversationId

      if (!conversationId || !responseMessage) {
        return
      }

      const text = textFromUIMessage(responseMessage)
      const reasoning = reasoningFromUIMessage(responseMessage)

      if (text !== '') {
        const parts = buildAssistantPartsFromUIMessage(responseMessage)

        await persistAssistantChatTurn(conversationId, text, {
          reasoning,
          parts: parts.length > 0 ? parts : null,
        })
      }
    },
    run: async ({ messages, tools: turnTools, signal, clientData }) => {
      turnClientData = clientData ?? turnClientData
      bindReelChatLocal(clientData)

      const system = clientData?.reelId
        ? await buildChatSystemPrompt(clientData.userId, clientData.reelId)
        : CHAT_INSTRUCTIONS

      return streamText({
        ...chat.toStreamTextOptions({
          tools: turnTools,
        }),
        model: anthropic(CHAT_MODEL),
        system,
        messages,
        abortSignal: signal,
        stopWhen: stepCountIs(8),
        maxOutputTokens: 8192,
        providerOptions: {
          anthropic: {
            thinking: { type: 'adaptive', display: 'summarized' },
          },
        },
      })
    },
  })
