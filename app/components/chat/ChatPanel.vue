<script setup lang="ts">
import type { PinActionTag } from "@prisma/client";
import { storeToRefs } from "pinia";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";

import ChatMessage from "~/components/chat/ChatMessage.vue";
import StreamingText from "~/components/chat/StreamingText.vue";
import ThinkingReasoning from "~/components/chat/ThinkingReasoning.vue";
import PinActionMenu from "~/components/reels/PinActionMenu.vue";
import { useChatStream } from "~/composables/useChatStream";
import { useChatHistory } from "~/features/chat/queries";
import { useReelAskStore, type AgentAskMessage } from "~/stores/reelAsk";

const { $trpc } = useNuxtApp();
const route = useRoute();
const askStore = useReelAskStore();
const chatStream = useChatStream();
const {
  messages,
  draftText,
  pendingPins,
  conversationId,
  versionId,
  playheadSeconds,
  lastEventId,
  reelId,
} = storeToRefs(askStore);

const routeReelId = computed(() => {
  const id = route.params.reelId;

  return typeof id === "string" ? id : "";
});

const { data: history, isPending: historyPending } =
  useChatHistory(routeReelId);

const LATEST_TURN_TOP_INSET = 24;

const threadRef = ref<HTMLElement | null>(null);
const streamingMessageId = ref<string | null>(null);
const liveStreamMessageId = ref<string | null>(null);
const threadViewportHeight = ref(0);
const threadReady = ref(false);
const holdLatestTurn = ref(false);
const actionsMenuOpen = ref(false);
const thinkingStartedAt = ref<number | null>(null);
let threadResizeObserver: ResizeObserver | null = null;
let streamAbort: AbortController | null = null;
let hydrateGeneration = 0;
let appliedHistoryFor: string | null = null;

const isAwaitingAgent = computed(() =>
  messages.value.some((message) => message.role === "agent" && message.pending),
);
const canSend = computed(
  () =>
    !isAwaitingAgent.value &&
    Boolean(versionId.value) &&
    (draftText.value.trim() !== "" || pendingPins.value.length > 0),
);
const canUseActions = computed(
  () => !isAwaitingAgent.value && Boolean(versionId.value),
);
const latestUserIndex = computed(() =>
  messages.value.findLastIndex((message) => message.role === "user"),
);
const latestAgentIndex = computed(() =>
  messages.value.at(-1)?.role === "agent" ? messages.value.length - 1 : -1,
);
const liveAgentMinHeight = computed(() => {
  const latestAgent = messages.value[latestAgentIndex.value];

  if (
    !latestAgent ||
    latestAgent.role !== "agent" ||
    threadViewportHeight.value === 0
  ) {
    return undefined;
  }

  const isLive =
    holdLatestTurn.value ||
    latestAgent.pending ||
    latestAgent.id === liveStreamMessageId.value ||
    latestAgent.id === streamingMessageId.value;

  if (!isLive) {
    return undefined;
  }

  return `${threadViewportHeight.value}px`;
});

function measureThread(): void {
  threadViewportHeight.value = threadRef.value?.clientHeight ?? 0;
}

function afterThreadLayout(callback: () => void): void {
  nextTick(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(callback);
    });
  });
}

function pinLatestQuestionToTop(smooth = true): void {
  const thread = threadRef.value;
  const latestTurn = thread?.querySelector<HTMLElement>(
    '[data-chat-turn="latest"]',
  );

  if (!thread || !latestTurn) {
    return;
  }

  measureThread();

  const nextTop =
    thread.scrollTop +
    latestTurn.getBoundingClientRect().top -
    thread.getBoundingClientRect().top -
    LATEST_TURN_TOP_INSET;

  if (smooth) {
    thread.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" });
    return;
  }

  thread.scrollTop = Math.max(0, nextTop);
}

function snapThreadToEnd(): void {
  const thread = threadRef.value;

  if (!thread) {
    return;
  }

  measureThread();
  thread.scrollTop = thread.scrollHeight;
}

function appearAtThreadEnd(): void {
  afterThreadLayout(() => {
    if (isAwaitingAgent.value) {
      pinLatestQuestionToTop(false);
    } else {
      snapThreadToEnd();
    }

    threadReady.value = true;
  });
}

function revealLatestTurn(): void {
  afterThreadLayout(() => {
    pinLatestQuestionToTop();
  });
}

function onStreamComplete(): void {
  streamingMessageId.value = null;
  liveStreamMessageId.value = null;
}

function stopActiveStream(): void {
  streamAbort?.abort();
  streamAbort = null;
}

function pendingAgent(): AgentAskMessage | undefined {
  const pending = messages.value.findLast(
    (message) => message.role === "agent" && message.pending,
  );

  return pending?.role === "agent" ? pending : undefined;
}

function pendingAgentText(): string {
  const pending = pendingAgent();

  return pending?.role === "agent" ? pending.text : "";
}

function elapsedThinkingSeconds(): number | null {
  if (thinkingStartedAt.value == null) {
    return null;
  }

  return Math.max(1, Math.round((Date.now() - thinkingStartedAt.value) / 1000));
}

function markReasoningSettled(reasoning?: string): void {
  const pending = pendingAgent();

  if (!pending) {
    return;
  }

  if (pending.reasoningSeconds != null) {
    if (reasoning !== undefined) {
      askStore.resolvePendingAgent(pending.text, null, {
        pending: true,
        reasoning: reasoning || pending.reasoning,
      });
    }

    return;
  }

  askStore.resolvePendingAgent(pending.text, null, {
    pending: true,
    reasoning: reasoning ?? pending.reasoning,
    reasoningSeconds: elapsedThinkingSeconds(),
  });
}

function applyReasoningDelta(delta: string): void {
  const pending = pendingAgent();

  if (!pending) {
    return;
  }

  if (thinkingStartedAt.value == null) {
    thinkingStartedAt.value = Date.now();
  }

  askStore.resolvePendingAgent(pending.text, null, {
    pending: true,
    reasoning: `${pending.reasoning}${delta}`,
  });
}

function applyStreamDelta(delta: string): void {
  markReasoningSettled();
  askStore.resolvePendingAgent(`${pendingAgentText()}${delta}`, null, {
    pending: true,
  });
}

function finishStreamText(text: string, reasoning?: string): void {
  const current = pendingAgentText();
  const next =
    (text.length >= current.length ? text : current || text).trim() ||
    "I finished that turn but the reply did not stream. Ask again.";
  const pending = pendingAgent();

  askStore.resolvePendingAgent(next, null, {
    reasoning: reasoning || pending?.reasoning,
    reasoningSeconds: pending?.reasoningSeconds ?? elapsedThinkingSeconds(),
  });
  thinkingStartedAt.value = null;
}

async function promptAgentStub(message: string): Promise<void> {
  try {
    const response = await $trpc.chat.send.mutate({
      message,
      conversationId: conversationId.value,
      reelId: reelId.value ?? undefined,
    });

    conversationId.value = response.conversationId;
    askStore.resolvePendingAgent(response.text, null);
    streamingMessageId.value =
      messages.value.findLast((entry) => entry.role === "agent")?.id ?? null;
  } catch {
    askStore.resolvePendingAgent("Could not reach the assistant.", null);
  }
}

async function promptAgentStream(message: string): Promise<void> {
  stopActiveStream();
  streamAbort = new AbortController();

  await chatStream.sendMessage(
    {
      message,
      conversationId: conversationId.value,
      reelId: reelId.value,
      lastEventId: lastEventId.value,
    },
    {
      onDelta: applyStreamDelta,
      onReasoningDelta: applyReasoningDelta,
      onReasoningEnd: () => {
        markReasoningSettled();
      },
      onDone: (payload) => {
        conversationId.value = payload.conversationId;
        askStore.setStreamSession({
          triggerSessionId: payload.triggerSessionId ?? null,
          lastEventId: payload.lastEventId ?? null,
        });
        finishStreamText(payload.text, payload.reasoning);
      },
      onError: (_message, status) => {
        if (status === 503 || status === 401) {
          void promptAgentStub(message);
          return;
        }

        askStore.resolvePendingAgent("Could not reach the assistant.", null);
      },
    },
    { signal: streamAbort.signal },
  );
}

async function promptAgent(message: string): Promise<void> {
  liveStreamMessageId.value =
    messages.value.findLast((entry) => entry.role === "agent")?.id ?? null;

  await promptAgentStream(message);
}

async function submitRevisionPins(userMessage: {
  text: string | null;
  pins: Array<{ timestampStart: number; actionTag: PinActionTag }>;
}): Promise<void> {
  if (!reelId.value || !versionId.value) {
    askStore.resolvePendingAgent(
      "Select a version before running actions.",
      null,
    );
    return;
  }

  askStore.pushAgentMessage({
    text: "Running signature…",
    pending: true,
  });

  try {
    for (const pin of userMessage.pins) {
      await $trpc.pins.create.mutate({
        reelId: reelId.value,
        versionId: versionId.value,
        timestampStart: pin.timestampStart,
        actionTag: pin.actionTag,
        note: userMessage.text ?? undefined,
      });
    }

    await $trpc.reels.submitRevisionBatch.mutate({ reelId: reelId.value });
  } catch {
    askStore.resolvePendingAgent("Could not start the revision run.", null);
  }
}

function submitComposer(): void {
  if (!canSend.value) {
    return;
  }

  const result = askStore.submitComposer();

  if (!result.userMessage) {
    return;
  }

  holdLatestTurn.value = true;

  if (result.triggersRun) {
    void submitRevisionPins(result.userMessage);
  } else if (result.userMessage.text) {
    thinkingStartedAt.value = Date.now();
    askStore.pushAgentMessage({
      text: "",
      pending: true,
    });
    void promptAgent(result.userMessage.text);
  }

  nextTick(() => {
    revealLatestTurn();
  });
}

function onComposerKeydown(event: KeyboardEvent): void {
  if (event.key !== "Enter" || event.shiftKey) {
    return;
  }

  event.preventDefault();
  submitComposer();
}

function onActionSelect(payload: {
  actionTag: PinActionTag;
  timestampStart: number;
}): void {
  askStore.attachPin(payload);
  actionsMenuOpen.value = false;
}

async function resumeInFlightTurn(): Promise<void> {
  const pendingAgent = messages.value.find(
    (message) => message.role === "agent" && message.pending,
  );

  if (!conversationId.value || !pendingAgent) {
    return;
  }

  liveStreamMessageId.value = pendingAgent.id;
  thinkingStartedAt.value ??= Date.now();
  stopActiveStream();
  streamAbort = new AbortController();

  await chatStream.resumeStream(
    {
      conversationId: conversationId.value,
      lastEventId: lastEventId.value,
    },
    {
      onDelta: applyStreamDelta,
      onReasoningDelta: applyReasoningDelta,
      onReasoningEnd: () => {
        markReasoningSettled();
      },
      onDone: (payload) => {
        askStore.setStreamSession({
          triggerSessionId: payload.triggerSessionId ?? null,
          lastEventId: payload.lastEventId ?? null,
        });
        finishStreamText(payload.text, payload.reasoning);
      },
      onError: () => {
        askStore.resolvePendingAgent("Could not resume the assistant.", null);
      },
    },
    { signal: streamAbort.signal },
  );
}

watch(isAwaitingAgent, (awaiting, wasAwaiting) => {
  if (wasAwaiting && !awaiting) {
    const latestAgent = [...messages.value]
      .reverse()
      .find((message) => message.role === "agent" && !message.pending);

    if (latestAgent && latestAgent.id !== liveStreamMessageId.value) {
      streamingMessageId.value = latestAgent.id;
    }
  }
});

function applyHistory(id: string): void {
  const thread = history.value;

  if (!thread) {
    return;
  }

  if (thread.messages.length > 0) {
    askStore.hydrateThread({
      ...thread,
      reelId: id,
    });
    return;
  }

  conversationId.value = thread.conversationId;
  askStore.setStreamSession({
    triggerSessionId: thread.triggerSessionId,
    lastEventId: thread.lastEventId,
  });
}

watch(
  [routeReelId, history, historyPending],
  ([id, , pending]) => {
    const generation = ++hydrateGeneration;

    if (!id) {
      threadReady.value = true;
      return;
    }

    if (appliedHistoryFor !== id) {
      holdLatestTurn.value = false;
      askStore.prepareReel(id);
      threadReady.value = false;
    }

    if (pending || appliedHistoryFor === id) {
      return;
    }

    appliedHistoryFor = id;
    applyHistory(id);

    if (generation !== hydrateGeneration) {
      return;
    }

    appearAtThreadEnd();
    void resumeInFlightTurn();
  },
  { immediate: true },
);

onMounted(() => {
  measureThread();
  threadResizeObserver = new ResizeObserver(() => {
    measureThread();
  });

  if (threadRef.value) {
    threadResizeObserver.observe(threadRef.value);
  }
});

onBeforeUnmount(() => {
  threadResizeObserver?.disconnect();
  stopActiveStream();
});
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="border-border flex items-center border-b px-4 py-3.5">
      <h2 class="text-foreground m-0 text-sm font-semibold">AI Chat</h2>
    </div>

    <div
      ref="threadRef"
      class="min-h-0 flex-1 overflow-y-auto overflow-anchor-none px-4 py-4 scroll-pt-6"
      :class="threadReady ? undefined : 'invisible'"
    >
      <div
        v-if="messages.length === 0"
        class="text-muted-foreground flex h-full flex-col items-center justify-center text-center text-sm"
      >
        No chats yet.
      </div>

      <TransitionGroup
        v-else
        :name="threadReady ? 'chat-message' : undefined"
        tag="div"
        class="flex min-h-full flex-col justify-end gap-5"
      >
        <ChatMessage
          v-for="(message, index) in messages"
          :key="message.id"
          :message-id="message.id"
          :role="message.role"
          :latest="index === latestUserIndex"
          :live="message.role === 'agent' && index === latestAgentIndex"
          :min-height="
            message.role === 'agent' && index === latestAgentIndex
              ? liveAgentMinHeight
              : undefined
          "
        >
          <p
            v-if="message.role === 'user' && message.text"
            class="text-foreground m-0 text-sm leading-relaxed"
          >
            {{ message.text }}
          </p>

          <template v-else-if="message.role === 'agent'">
            <div class="flex flex-col gap-2">
              <ThinkingReasoning
                v-if="message.pending || message.reasoning"
                :reasoning="message.reasoning"
                :pending="message.pending && !message.text"
                :elapsed-seconds="message.reasoningSeconds"
              />
              <StreamingText
                v-if="message.text"
                :text="message.text"
                :animate="
                  message.id === streamingMessageId ||
                  message.id === liveStreamMessageId
                "
                :pending="message.pending"
                @complete="onStreamComplete"
              />
            </div>
          </template>
        </ChatMessage>
      </TransitionGroup>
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
          :disabled="isAwaitingAgent || !versionId"
          @keydown="onComposerKeydown"
        />

        <div class="flex items-center justify-between">
          <PinActionMenu
            v-model="actionsMenuOpen"
            :timestamp-start="playheadSeconds"
            :disabled="!canUseActions"
            location="top start"
            @select="onActionSelect"
          >
            <template #activator="{ props: activatorProps }">
              <v-btn
                v-bind="activatorProps"
                variant="text"
                density="comfortable"
                rounded="lg"
                class="text-foreground text-none"
                :disabled="!canUseActions"
              >
                <template #prepend>
                  <v-icon icon="lucide:plus" size="18" />
                </template>
                Actions
              </v-btn>
            </template>
          </PinActionMenu>

          <v-btn
            icon
            variant="flat"
            rounded="circle"
            size="small"
            class="bg-foreground/10"
            :color="canSend ? 'primary' : 'foreground/10'"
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

<style scoped>
.chat-message-enter-active {
  transition: opacity 180ms ease;
}

.chat-message-enter-from {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .chat-message-enter-active {
    transition: none;
  }

  .chat-message-enter-from {
    opacity: 1;
  }
}
</style>
