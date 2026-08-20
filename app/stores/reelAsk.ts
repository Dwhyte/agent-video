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
}

export type AgentAskMessage = {
  id: string
  role: 'agent'
  text: string
  versionNumber: number | null
  pending: boolean
}

export type AskMessage = UserAskMessage | AgentAskMessage

export type AskThreadSeed = {
  id: string
  role: 'user' | 'agent'
  text: string | null
  pins: AskPin[]
  versionNumber: number | null
  pending: boolean
}

type ReelPinSeed = {
  id: string
  timestampStart: number
  actionTag: PinActionTag
  note: string | null
  status: string
}

export function buildAskSeedFromReel(input: {
  reelId: string
  versionNumber: number | null
  openPins: ReelPinSeed[]
}): AskThreadSeed[] {
  if (input.openPins.length === 0 && input.versionNumber === null) {
    return []
  }

  const seed: AskThreadSeed[] = []

  if (input.openPins.length > 0) {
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
    })
  }

  return seed
}

export const useReelAskStore = defineStore('reelAsk', () => {
  const reelId = ref<string | null>(null)
  const messages = ref<AskMessage[]>([])
  const pendingPins = ref<PinDraft[]>([])
  const draftText = ref('')

  function bindReel(id: string, seedThread: AskThreadSeed[] = []): void {
    if (reelId.value !== id) {
      reelId.value = id
      messages.value = seedThread.map((message) => {
        if (message.role === 'user') {
          return {
            id: message.id,
            role: 'user' as const,
            text: message.text,
            pins: message.pins,
          }
        }

        return {
          id: message.id,
          role: 'agent' as const,
          text: message.text ?? '',
          versionNumber: message.versionNumber,
          pending: message.pending,
        }
      })
      pendingPins.value = []
      draftText.value = ''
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
      versionNumber: payload.versionNumber ?? null,
      pending: payload.pending ?? false,
    })
  }

  function resolvePendingAgent(text: string, versionNumber: number | null): void {
    const pendingIndex = messages.value.findLastIndex(
      (message) => message.role === 'agent' && message.pending,
    )

    if (pendingIndex === -1) {
      pushAgentMessage({ text, versionNumber, pending: false })

      return
    }

    const pendingMessage = messages.value[pendingIndex] as AgentAskMessage
    messages.value[pendingIndex] = {
      ...pendingMessage,
      text,
      versionNumber,
      pending: false,
    }
  }

  return {
    reelId,
    messages,
    pendingPins,
    draftText,
    bindReel,
    attachPin,
    removePin,
    sendMessage,
    pushAgentMessage,
    resolvePendingAgent,
  }
})
