<script setup lang="ts">
import { storeToRefs } from 'pinia'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue'

import StreamingText from '~/components/chat/StreamingText.vue'
import ThinkingState from '~/components/chat/ThinkingState.vue'
import { useReelAskStore } from '~/stores/reelAsk'

const { $trpc } = useNuxtApp()
const askStore = useReelAskStore()
const { messages, draftText, pendingPins, conversationId } = storeToRefs(askStore)

const threadRef = ref<HTMLElement | null>(null)
const streamingMessageId = ref<string | null>(null)
const followStream = ref(true)
const ignoreScrollUntil = ref(0)
const threadViewportHeight = ref(0)
let threadResizeObserver: ResizeObserver | null = null

const isAwaitingAgent = computed(() =>
  messages.value.some((message) => message.role === 'agent' && message.pending),
)
const canSend = computed(
  () =>
    !isAwaitingAgent.value
    && (draftText.value.trim() !== '' || pendingPins.value.length > 0),
)
const latestUserIndex = computed(() =>
  messages.value.findLastIndex((message) => message.role === 'user'),
)
const latestAgentIndex = computed(() =>
  messages.value.at(-1)?.role === 'agent' ? messages.value.length - 1 : -1,
)
const liveAgentMinHeight = computed(() => {
  const latestAgent = messages.value[latestAgentIndex.value]

  if (!latestAgent || latestAgent.role !== 'agent') {
    return undefined
  }

  const isLive =
    latestAgent.pending || latestAgent.id === streamingMessageId.value

  if (!isLive || threadViewportHeight.value === 0) {
    return undefined
  }

  return `${threadViewportHeight.value}px`
})

function measureThread(): void {
  threadViewportHeight.value = threadRef.value?.clientHeight ?? 0
}

function isNearBottom(thread: HTMLElement): boolean {
  return thread.scrollHeight - thread.scrollTop - thread.clientHeight < 96
}

function pinLatestQuestionToTop(): void {
  const thread = threadRef.value
  const latestTurn = thread?.querySelector<HTMLElement>(
    '[data-chat-turn="latest"]',
  )

  if (!thread || !latestTurn) {
    return
  }

  measureThread()
  followStream.value = true
  ignoreScrollUntil.value = Date.now() + 800

  const nextTop =
    thread.scrollTop
    + latestTurn.getBoundingClientRect().top
    - thread.getBoundingClientRect().top

  thread.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' })
}

function revealLatestTurn(): void {
  nextTick(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pinLatestQuestionToTop()
      })
    })
  })
}

function onThreadScroll(): void {
  const thread = threadRef.value

  if (!thread || Date.now() < ignoreScrollUntil.value) {
    return
  }

  followStream.value = isNearBottom(thread)
}

function onStreamComplete(): void {
  onStreamReveal()
  streamingMessageId.value = null
}

function onStreamReveal(): void {
  const thread = threadRef.value
  const agentBody = thread?.querySelector<HTMLElement>(
    '[data-chat-agent-body="live"]',
  )

  if (!thread || !agentBody || !followStream.value) {
    return
  }

  const overflow =
    agentBody.getBoundingClientRect().bottom
    - thread.getBoundingClientRect().bottom
    + 16

  if (overflow <= 0) {
    return
  }

  ignoreScrollUntil.value = Date.now() + 80
  thread.scrollTo({ top: thread.scrollTop + overflow, behavior: 'auto' })
}

async function promptAgent(message: string): Promise<void> {
  try {
    const response = await $trpc.chat.send.mutate({
      message,
      conversationId: conversationId.value,
      reelId: askStore.reelId ?? undefined,
    })

    conversationId.value = response.conversationId
    askStore.resolvePendingAgent(response.text, null)
  } catch {
    askStore.resolvePendingAgent('Could not reach the assistant.', null)
  }
}

function submitComposer(): void {
  if (!canSend.value) {
    return
  }

  const result = askStore.submitComposer()

  if (result.userMessage && !result.triggersRun && result.userMessage.text) {
    askStore.pushAgentMessage({
      text: '',
      pending: true,
    })
    void promptAgent(result.userMessage.text)
  }

  nextTick(() => {
    revealLatestTurn()
  })
}

function onComposerKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' || event.shiftKey) {
    return
  }

  event.preventDefault()
  submitComposer()
}

watch(isAwaitingAgent, (awaiting, wasAwaiting) => {
  if (wasAwaiting && !awaiting) {
    const latestAgent = [...messages.value]
      .reverse()
      .find((message) => message.role === 'agent')

    streamingMessageId.value = latestAgent?.id ?? null
  }
})

watch(
  () => messages.value.length,
  () => {
    if (followStream.value) {
      revealLatestTurn()
    }
  },
)

onMounted(() => {
  measureThread()
  threadResizeObserver = new ResizeObserver(() => {
    measureThread()
  })

  if (threadRef.value) {
    threadResizeObserver.observe(threadRef.value)
  }
})

onBeforeUnmount(() => {
  threadResizeObserver?.disconnect()
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="border-border flex items-center border-b px-4 py-3.5">
      <h2 class="text-foreground m-0 text-sm font-semibold">
        AI Chat
      </h2>
    </div>

    <div
      ref="threadRef"
      class="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      @scroll.passive="onThreadScroll"
    >
      <div
        v-if="messages.length === 0"
        class="text-muted-foreground flex h-full flex-col items-center justify-center text-center text-sm"
      >
        No chats yet.
      </div>

      <div v-else class="flex min-h-full flex-col gap-4">
        <div
          v-for="(message, index) in messages"
          :key="message.id"
          class="flex"
          :class="message.role === 'user' ? 'justify-end' : 'justify-start'"
          :data-chat-role="message.role"
          :data-chat-turn="index === latestUserIndex ? 'latest' : undefined"
        >
          <p
            v-if="message.role === 'user' && message.text"
            class="bg-muted text-foreground m-0 max-w-[90%] rounded-2xl px-3 py-2 text-sm leading-relaxed"
          >
            {{ message.text }}
          </p>

          <div
            v-else-if="message.role === 'agent'"
            class="flex w-full max-w-[90%] flex-col gap-2"
            :style="
              index === latestAgentIndex
                ? { minHeight: liveAgentMinHeight }
                : undefined
            "
          >
            <div
              :data-chat-agent-body="
                index === latestAgentIndex ? 'live' : undefined
              "
            >
              <ThinkingState v-if="message.pending" />
              <StreamingText
                v-if="message.text && !message.pending"
                :text="message.text"
                :animate="message.id === streamingMessageId"
                @reveal="onStreamReveal"
                @complete="onStreamComplete"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="shrink-0 px-3 pb-3">
      <div class="bg-muted flex flex-col gap-2 rounded-3xl px-4 pt-3.5 pb-2.5">
        <v-textarea
          v-model="draftText"
          auto-grow
          no-resize
          rows="1"
          max-height="400"
          variant="plain"
          hide-details
          density="compact"
          placeholder="Ask me anything..."
          aria-label="Message"
          class="chat-composer-field"
          :disabled="isAwaitingAgent"
          @keydown="onComposerKeydown"
        />

        <div class="flex items-center justify-between">
          <v-btn
            variant="text"
            density="comfortable"
            rounded="lg"
            class="text-foreground text-none"
          >
            <template #prepend>
              <v-icon icon="lucide:plus" size="18" />
            </template>
            Actions
          </v-btn>

          <v-btn
            icon
            variant="flat"
            rounded="circle"
            size="small"
            class="bg-foreground/10"
            aria-label="Send"
            :disabled="!canSend"
            @click="submitComposer"
          >
            <v-icon icon="lucide:arrow-up" size="18" />
          </v-btn>
        </div>
      </div>
    </div>
  </div>
</template>
