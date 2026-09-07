import type { PinActionTag } from '@prisma/client'
import { defineStore } from 'pinia'

export type PinDraft = {
  id: string
  timestampStart: number
  actionTag: PinActionTag
}

export type AskPin = {
  id: string
  timestampStart: number
  actionTag: PinActionTag
}

export type UserAskMessage = {
  id: string
  role: 'user'
  text: string | null
  pins: AskPin[]
  createdAt: number
}

export type ChatMessagePart =
  | { type: 'briefing'; clips: number; signatureBook: string; maxLength: string }
  | { type: 'starter_chips'; chips: string[] }
  | { type: 'tool_progress'; label: string; done?: boolean }
  | { type: 'caption_preview'; captionId: string; text: string; start: number }
  | { type: 'version'; versionNumber: number; versionId: string }

export type AgentAskMessage = {
  id: string
  role: 'agent'
  text: string
  reasoning: string
  reasoningSeconds: number | null
  versionNumber: number | null
  parts: ChatMessagePart[]
  pending: boolean
  createdAt: number
}

export type AskMessage = UserAskMessage | AgentAskMessage

export type AskThreadSeed = {
  id: string
  role: 'user' | 'agent'
  text: string | null
  pins: AskPin[]
  versionNumber: number | null
  pending: boolean
  createdAt: number
}

type ReelPinSeed = {
  id: string
  timestampStart: number
  actionTag: PinActionTag
  note: string | null
  status: string
  createdAt?: Date | string
}

function toMillis(value: Date | string | number | null | undefined): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (value == null) {
    return Date.now()
  }

  const parsed = new Date(value).getTime()

  return Number.isNaN(parsed) ? Date.now() : parsed
}

export function buildAskSeedFromReel(_input: {
  reelId: string
  versionNumber: number | null
  versionCreatedAt?: Date | string | null
  openPins: ReelPinSeed[]
}): AskThreadSeed[] {
  return []
}

export const useReelAskStore = defineStore('reelAsk', () => {
  const reelId = ref<string | null>(null)
  const conversationId = ref<string | null>(null)
  const versionId = ref<string | null>(null)
  const playheadSeconds = ref(0)
  const triggerSessionId = ref<string | null>(null)
  const lastEventId = ref<string | null>(null)
  const messages = ref<AskMessage[]>([])
  const pendingPins = ref<PinDraft[]>([])
  const draftText = ref('')
  const historyApplied = ref(false)

  function seedMessages(seedThread: AskThreadSeed[]): AskMessage[] {
    return seedThread.map((message) => {
      if (message.role === 'user') {
        return {
          id: message.id,
          role: 'user' as const,
          text: message.text,
          pins: message.pins,
          createdAt: message.createdAt,
        }
      }

      return {
        id: message.id,
        role: 'agent' as const,
        text: message.text ?? '',
        reasoning: '',
        reasoningSeconds: null,
        versionNumber: message.versionNumber,
        parts: [],
        pending: message.pending,
        createdAt: message.createdAt,
      }
    })
  }

  function prepareReel(id: string): void {
    if (reelId.value === id) {
      return
    }

    reelId.value = id
    conversationId.value = null
    versionId.value = null
    playheadSeconds.value = 0
    triggerSessionId.value = null
    lastEventId.value = null
    messages.value = []
    pendingPins.value = []
    draftText.value = ''
    historyApplied.value = false
  }

  function bindReel(id: string, seedThread: AskThreadSeed[] = []): void {
    if (reelId.value !== id) {
      prepareReel(id)
    }

    if (historyApplied.value || messages.value.length > 0) {
      return
    }

    messages.value = seedMessages(seedThread)
  }

  function hydrateThread(input: {
    reelId?: string
    conversationId: string
    triggerSessionId?: string | null
    lastEventId?: string | null
    messages: Array<{
      id: string
      role: 'user' | 'assistant' | 'agent'
      content: string
      reasoning?: string | null
      parts?: ChatMessagePart[] | null
      createdAt: Date | string | number
    }>
  }): void {
    if (input.reelId && reelId.value && input.reelId !== reelId.value) {
      return
    }

    conversationId.value = input.conversationId
    triggerSessionId.value = input.triggerSessionId ?? null
    lastEventId.value = input.lastEventId ?? null

    if (input.messages.length === 0) {
      return
    }

    historyApplied.value = true
    messages.value = input.messages.map((message) => {
      const createdAt = toMillis(message.createdAt)

      if (message.role === 'user') {
        return {
          id: message.id,
          role: 'user' as const,
          text: message.content,
          pins: [],
          createdAt,
        }
      }

      return {
        id: message.id,
        role: 'agent' as const,
        text: message.content,
        reasoning: message.reasoning ?? '',
        reasoningSeconds: null,
        versionNumber: null,
        parts: message.parts ?? [],
        pending: false,
        createdAt,
      }
    })
  }

  function setVersionId(id: string | null): void {
    versionId.value = id
  }

  function setPlayheadSeconds(seconds: number): void {
    playheadSeconds.value = seconds
  }

  function setStreamSession(payload: {
    triggerSessionId?: string | null
    lastEventId?: string | null
  }): void {
    if (payload.triggerSessionId !== undefined) {
      triggerSessionId.value = payload.triggerSessionId
    }

    if (payload.lastEventId !== undefined) {
      lastEventId.value = payload.lastEventId
    }
  }

  function attachPin(payload: { actionTag: PinActionTag; timestampStart: number }): void {
    pendingPins.value.push({
      id: `pending-pin-${Date.now()}-${pendingPins.value.length}`,
      timestampStart: payload.timestampStart,
      actionTag: payload.actionTag,
    })
  }

  function removePin(id: string): void {
    pendingPins.value = pendingPins.value.filter((pin) => pin.id !== id)
  }

  function sendMessage(): { userMessage: UserAskMessage | null } {
    const text = draftText.value.trim()

    if (text === '') {
      return { userMessage: null }
    }

    const userMessage: UserAskMessage = {
      id: `ask-user-${Date.now()}`,
      role: 'user',
      text,
      pins: [],
      createdAt: Date.now(),
    }

    messages.value.push(userMessage)
    draftText.value = ''

    return { userMessage }
  }

  function pushAgentMessage(payload: {
    text: string
    versionNumber?: number | null
    parts?: ChatMessagePart[]
    pending?: boolean
  }): void {
    messages.value.push({
      id: `ask-agent-${Date.now()}`,
      role: 'agent',
      text: payload.text,
      reasoning: '',
      reasoningSeconds: null,
      versionNumber: payload.versionNumber ?? null,
      parts: payload.parts ?? [],
      pending: payload.pending ?? false,
      createdAt: Date.now(),
    })
  }

  function submitComposer(): { userMessage: UserAskMessage | null } {
    return sendMessage()
  }

  function resolvePendingAgent(
    text: string,
    versionNumber: number | null,
    options?: {
      pending?: boolean
      reasoning?: string
      reasoningSeconds?: number | null
      parts?: ChatMessagePart[]
    },
  ): void {
    const keepPending = options?.pending ?? false
    const pendingIndex = messages.value.findLastIndex(
      (message) => message.role === 'agent' && message.pending,
    )

    if (pendingIndex === -1) {
      pushAgentMessage({ text, versionNumber, pending: keepPending, parts: options?.parts })

      return
    }

    const pendingMessage = messages.value[pendingIndex] as AgentAskMessage
    messages.value[pendingIndex] = {
      ...pendingMessage,
      text,
      versionNumber: versionNumber ?? pendingMessage.versionNumber,
      pending: keepPending,
      reasoning: options?.reasoning ?? pendingMessage.reasoning,
      reasoningSeconds: options?.reasoningSeconds ?? pendingMessage.reasoningSeconds,
      parts: options?.parts ?? pendingMessage.parts,
    }
  }

  function appendAgentParts(parts: ChatMessagePart[]): void {
    const pendingIndex = messages.value.findLastIndex(
      (message) => message.role === 'agent' && message.pending,
    )

    if (pendingIndex === -1) {
      return
    }

    const pendingMessage = messages.value[pendingIndex] as AgentAskMessage
    const merged = [...pendingMessage.parts]

    for (const part of parts) {
      const exists = merged.some((existing) => {
        if (part.type === 'version' && existing.type === 'version') {
          return existing.versionId === part.versionId
        }

        if (part.type === 'caption_preview' && existing.type === 'caption_preview') {
          return existing.captionId === part.captionId
        }

        return false
      })

      if (!exists) {
        merged.push(part)
      }
    }

    messages.value[pendingIndex] = {
      ...pendingMessage,
      parts: merged,
      versionNumber:
        parts.find((part) => part.type === 'version')?.versionNumber
        ?? pendingMessage.versionNumber,
    }
  }

  return {
    reelId,
    conversationId,
    versionId,
    playheadSeconds,
    triggerSessionId,
    lastEventId,
    messages,
    pendingPins,
    draftText,
    prepareReel,
    bindReel,
    hydrateThread,
    setVersionId,
    setPlayheadSeconds,
    setStreamSession,
    attachPin,
    removePin,
    sendMessage,
    submitComposer,
    pushAgentMessage,
    resolvePendingAgent,
    appendAgentParts,
  }
})
