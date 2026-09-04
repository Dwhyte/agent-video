import { chat } from '@trigger.dev/sdk/ai'
import { streamText, stepCountIs, tool } from 'ai'
import { anthropic } from '@ai-sdk/anthropic'
import { z } from 'zod'

import {
  buildChatSystemPrompt,
  CHAT_MODEL,
  CHAT_INSTRUCTIONS,
  loadReelContext,
  persistAssistantChatTurn,
} from '../services/ai/chatAgent'
import { applyMappedPinRevision } from '../services/reels/applyMappedPinRevision'

const clientDataSchema = z.object({
  userId: z.string().uuid(),
  conversationId: z.string().min(1),
  reelId: z.string().min(1).optional(),
})

const reelChatLocal = chat.local<z.infer<typeof clientDataSchema>>({
  id: 'reel-chat-context',
})

const tools = {
  inspectReel: tool({
    description: 'Return a concise summary of the reel the user is editing.',
    inputSchema: z.object({
      reelId: z.string().min(1).optional(),
    }),
    execute: async ({ reelId }) => {
      const clientData = reelChatLocal.get()
      const resolvedReelId = reelId ?? clientData?.reelId

      if (!clientData?.userId || !resolvedReelId) {
        return 'No reel is in context for this chat.'
      }

      const contextText = await loadReelContext(clientData.userId, resolvedReelId)

      return contextText ?? 'Reel not found or not accessible.'
    },
  }),
  applyMappedPin: tool({
    description:
      'Apply a single mapped pin to the latest reel version and create the next revision version when mappable.',
    inputSchema: z.object({
      reelId: z.string().min(1),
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
      const clientData = reelChatLocal.get()

      if (!clientData?.userId) {
        return { ok: false, error: 'Missing chat user context.' }
      }

      const result = await applyMappedPinRevision(clientData.userId, input)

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
    onBoot: async () => {
      reelChatLocal.init({
        userId: '',
        conversationId: '',
      })
    },
    onTurnStart: async ({ clientData }) => {
      if (clientData) {
        Object.assign(reelChatLocal, clientData)
      }
    },
    onTurnComplete: async ({ clientData, responseMessage }) => {
      const conversationId = clientData?.conversationId

      if (!conversationId || !responseMessage) {
        return
      }

      const text = textFromUIMessage(responseMessage)
      const reasoning = reasoningFromUIMessage(responseMessage)

      if (text !== '') {
        await persistAssistantChatTurn(conversationId, text, { reasoning })
      }
    },
    run: async ({ messages, tools: turnTools, signal, clientData }) => {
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
            thinking: { type: 'adaptive', display: 'updates' },
            sendReasoning: true,
          },
        },
      })
    },
  })
