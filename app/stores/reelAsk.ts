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

export type AgentAskMessage = {
  id: string
  role: 'agent'
  text: string
  reasoning: string
  reasoningSeconds: number | null
  versionNumber: number | null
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

export function buildAskSeedFromReel(input: {
  reelId: string
  versionNumber: number | null
  versionCreatedAt?: Date | string | null
  openPins: ReelPinSeed[]
}): AskThreadSeed[] {
  if (input.openPins.length === 0 && input.versionNumber === null) {
    return []
  }

  const seed: AskThreadSeed[] = []

  if (input.openPins.length > 0) {
    const firstPin = input.openPins[0]!
    const earliestPin = input.openPins.reduce((oldest, pin) => {
      if (!pin.createdAt) {
        return oldest
      }

      if (!oldest.createdAt) {
        return pin
      }

      return toMillis(pin.createdAt) < toMillis(oldest.createdAt) ? pin : oldest
    }, firstPin)

    seed.push({
      id: `ask-${input.reelId}-seed-user`,
      role: 'user',
      text: input.openPins.find((pin) => pin.note)?.note ?? null,
      pins: input.openPins.map((pin) => ({
        id: pin.id,
        timestampStart: pin.timestampStart,
        actionTag: pin.actionTag,
      })),
      versionNumber: null,
      pending: false,
      createdAt: toMillis(earliestPin.createdAt),
    })
  }

  if (input.versionNumber !== null) {
    seed.push({
      id: `ask-${input.reelId}-seed-agent`,
      role: 'agent',
      text: `Done · v${input.versionNumber}`,
      pins: [],
      versionNumber: input.versionNumber,
      pending: false,
      createdAt: toMillis(input.versionCreatedAt),
    })
  }

  return seed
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

  function sendMessage(): { triggersRun: boolean; userMessage: UserAskMessage | null } {
    const text = draftText.value.trim()
    const pins = pendingPins.value.map((pin) => ({
      id: pin.id,
      timestampStart: pin.timestampStart,
      actionTag: pin.actionTag,
    }))

    if (text === '' && pins.length === 0) {
      return { triggersRun: false, userMessage: null }
    }

    const userMessage: UserAskMessage = {
      id: `ask-user-${Date.now()}`,
      role: 'user',
      text: text || null,
      pins,
      createdAt: Date.now(),
    }

    messages.value.push(userMessage)
    draftText.value = ''
    pendingPins.value = []

    return {
      triggersRun: pins.length > 0,
      userMessage,
    }
  }

  function pushAgentMessage(payload: { text: string; versionNumber?: number | null; pending?: boolean }): void {
    messages.value.push({
      id: `ask-agent-${Date.now()}`,
      role: 'agent',
      text: payload.text,
      reasoning: '',
      reasoningSeconds: null,
      versionNumber: payload.versionNumber ?? null,
      pending: payload.pending ?? false,
      createdAt: Date.now(),
    })
  }

  function submitComposer(): { triggersRun: boolean; userMessage: UserAskMessage | null } {
    return sendMessage()
  }

  function resolvePendingAgent(
    text: string,
    versionNumber: number | null,
    options?: {
      pending?: boolean
      reasoning?: string
      reasoningSeconds?: number | null
    },
  ): void {
    const keepPending = options?.pending ?? false
    const pendingIndex = messages.value.findLastIndex(
      (message) => message.role === 'agent' && message.pending,
    )

    if (pendingIndex === -1) {
      pushAgentMessage({ text, versionNumber, pending: keepPending })

      return
    }

    const pendingMessage = messages.value[pendingIndex] as AgentAskMessage
    messages.value[pendingIndex] = {
      ...pendingMessage,
      text,
      versionNumber,
      pending: keepPending,
      reasoning: options?.reasoning ?? pendingMessage.reasoning,
      reasoningSeconds: options?.reasoningSeconds ?? pendingMessage.reasoningSeconds,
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
  }
})
