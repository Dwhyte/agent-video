<script setup lang="ts">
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
import ChatMessageParts from "~/components/chat/ChatMessageParts.vue";
import ChatStarterChips from "~/components/chat/ChatStarterChips.vue";
import ChatToolProgress from "~/components/chat/ChatToolProgress.vue";
import ChatUnderstandPipeline from "~/components/chat/ChatUnderstandPipeline.vue";
import StreamingText from "~/components/chat/StreamingText.vue";
import ThinkingReasoning from "~/components/chat/ThinkingReasoning.vue";
import { useChatStream } from "~/composables/useChatStream";
import { useOverlayScrollbar } from "~/composables/useOverlayScrollbar";
import { useChatHistory } from "~/features/chat/queries";
import { useReel } from "~/features/reels/queries";
import { isTranscribeRunActive } from "~/lib/reelRun";
import { useAgentStageStore } from "~/stores/agentStage";
import { useReelAskStore, type AgentAskMessage } from "~/stores/reelAsk";

const emit = defineEmits<{
  captionApplied: [
    payload: {
      start: number;
      versionId: string;
      versionNumber: number;
    },
  ];
}>();

const { $trpc } = useNuxtApp();
const route = useRoute();
const askStore = useReelAskStore();
const agentStage = useAgentStageStore();
const chatStream = useChatStream();
const {
  messages,
  draftText,
  conversationId,
  versionId,
  reelId,
  lastEventId,
} = storeToRefs(askStore);
const { toolProgress } = storeToRefs(agentStage);

const routeReelId = computed(() => {
  const id = route.params.reelId;

  return typeof id === "string" ? id : "";
});

const { data: history, isPending: historyPending } =
  useChatHistory(routeReelId);
const { data: reel } = useReel(routeReelId);

const isUploadingReel = computed(() => reel.value?.status === "uploading");

const speechLineCount = computed(() => {
  const composition = reel.value?.currentVersion?.composition as
    | { tracks?: { speech?: unknown[] } }
    | null
    | undefined;

  return composition?.tracks?.speech?.length ?? 0;
});

const isTranscribing = computed(() =>
  isTranscribeRunActive(reel.value?.latestRun ?? null),
);

const briefingClipCount = computed(() => {
  const intro = messages.value.find(
    (message) =>
      message.role === "agent" &&
      message.parts.some((part) => part.type === "briefing"),
  );

  if (!intro || intro.role !== "agent") {
    return reel.value?.sourceClips.length ?? 0;
  }

  const briefing = intro.parts.find((part) => part.type === "briefing");

  return briefing?.type === "briefing"
    ? briefing.clips
    : (reel.value?.sourceClips.length ?? 0);
});

function messageHasBriefing(message: AgentAskMessage): boolean {
  return message.parts.some((part) => part.type === "briefing");
}

const LATEST_TURN_TOP_INSET = 24;

const threadRef = ref<HTMLElement | null>(null);
const { scrollbarActive, revealScrollbar } = useOverlayScrollbar();
const streamingMessageId = ref<string | null>(null);
const liveStreamMessageId = ref<string | null>(null);
const threadViewportHeight = ref(0);
const threadReady = ref(false);
const holdLatestTurn = ref(false);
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
    !isUploadingReel.value &&
    Boolean(versionId.value) &&
    draftText.value.trim() !== "",
);
const composerDisabled = computed(
  () => isAwaitingAgent.value || !versionId.value || isUploadingReel.value,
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

const starterChips = computed(() => {
  const intro = messages.value.find(
    (message) =>
      message.role === "agent" &&
      message.parts.some((part) => part.type === "starter_chips"),
  );

  if (!intro || intro.role !== "agent") {
    return [] as string[];
  }

  const chipsPart = intro.parts.find((part) => part.type === "starter_chips");

  return chipsPart?.type === "starter_chips" ? chipsPart.chips : [];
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
  agentStage.clearToolProgress();
  agentStage.notifyTurnSettled();
}

function toolProgressLabel(toolName: string | null): string {
  if (toolName === "addCaption") {
    return "Placing caption on canvas…";
  }

  if (toolName === "runHouseCut") {
    return "Starting house cut…";
  }

  if (toolName === "inspectReel") {
    return "Reading reel context…";
  }

  return "Working on your edit…";
}

function handleToolStart(toolName: string | null): void {
  agentStage.pushToolProgress(toolProgressLabel(toolName));
}

function applyCaptionToolResult(result: Record<string, unknown>): boolean {
  if (result.ok !== true || result.type !== "caption_added") {
    return false;
  }

  const caption = result.caption as Record<string, unknown> | undefined
  const versionIdResult =
    typeof result.versionId === "string" ? result.versionId : null
  const versionNumber =
    typeof result.versionNumber === "number" ? result.versionNumber : null

  if (!caption || versionIdResult == null || versionNumber == null) {
    return false;
  }

  const start = typeof caption.start === "number" ? caption.start : 1
  const text = typeof caption.text === "string" ? caption.text : ""
  const x = typeof caption.x === "number" ? caption.x : 50
  const y = typeof caption.y === "number" ? caption.y : 84
  const duration =
    typeof caption.duration === "number" ? caption.duration : 2.4
  const fontSize =
    typeof caption.fontSize === "number" ? caption.fontSize : undefined
  const id = typeof caption.id === "string" ? caption.id : `cap-${Date.now()}`

  agentStage.beginCaptionDraft({
    id,
    start,
    duration,
    text,
    x,
    y,
    fontSize,
    versionId: versionIdResult,
  })

  agentStage.setPendingVersionId(versionIdResult)

  emit("captionApplied", {
    start,
    versionId: versionIdResult,
    versionNumber,
  })

  askStore.appendAgentParts([
    {
      type: 'caption_preview',
      captionId: id,
      text,
      start,
    },
    {
      type: 'version',
      versionNumber,
      versionId: versionIdResult,
    },
  ])

  return true
}

function handleToolResult(payload: {
  toolName: string | null;
  result: unknown;
}): void {
  agentStage.completeLatestToolProgress();

  if (!payload.result || typeof payload.result !== "object") {
    return;
  }

  const result = payload.result as Record<string, unknown>

  if (
    payload.toolName === "addCaption"
    || result.type === "caption_added"
  ) {
    applyCaptionToolResult(result)
  }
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

function streamHandlers(message: string) {
  return {
    onDelta: applyStreamDelta,
    onReasoningDelta: applyReasoningDelta,
    onReasoningEnd: () => {
      markReasoningSettled();
    },
    onToolStart: handleToolStart,
    onToolResult: handleToolResult,
    onCaption: applyCaptionToolResult,
    onDone: (payload: {
      conversationId: string
      triggerSessionId?: string | null
      lastEventId?: string
      text: string
      reasoning: string
    }) => {
      conversationId.value = payload.conversationId;
      askStore.setStreamSession({
        triggerSessionId: payload.triggerSessionId ?? null,
        lastEventId: payload.lastEventId ?? null,
      });
      finishStreamText(payload.text, payload.reasoning);
    },
    onError: (_msg: string, status?: number) => {
      if (status === 503 || status === 401) {
        void promptAgentStub(message);
        return;
      }

      askStore.resolvePendingAgent("Could not reach the assistant.", null);
      agentStage.clearToolProgress();
    },
  };
}

async function promptAgentStream(message: string): Promise<void> {
  stopActiveStream();
  streamAbort = new AbortController();
  agentStage.clearToolProgress();

  await chatStream.sendMessage(
    {
      message,
      conversationId: conversationId.value,
      reelId: reelId.value,
      lastEventId: lastEventId.value,
    },
    streamHandlers(message),
    { signal: streamAbort.signal },
  );
}

async function promptAgent(message: string): Promise<void> {
  liveStreamMessageId.value =
    messages.value.findLast((entry) => entry.role === "agent")?.id ?? null;

  await promptAgentStream(message);
}

function submitComposer(textOverride?: string): void {
  if (isAwaitingAgent.value || !versionId.value || isUploadingReel.value) {
    return;
  }

  if (textOverride) {
    draftText.value = textOverride;
  }

  const result = askStore.submitComposer();

  if (!result.userMessage?.text) {
    return;
  }

  holdLatestTurn.value = true;
  thinkingStartedAt.value = Date.now();
  askStore.pushAgentMessage({
    text: "",
    pending: true,
  });
  void promptAgent(result.userMessage.text);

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

function onStarterChip(chip: string): void {
  submitComposer(chip);
}

async function resumeInFlightTurn(): Promise<void> {
  const pendingAgentMessage = messages.value.find(
    (message) => message.role === "agent" && message.pending,
  );

  if (!conversationId.value || !pendingAgentMessage) {
    return;
  }

  liveStreamMessageId.value = pendingAgentMessage.id;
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
      onToolStart: handleToolStart,
      onToolResult: handleToolResult,
      onCaption: applyCaptionToolResult,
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

  conversationId.value = thread.conversationId;
  askStore.setStreamSession({
    triggerSessionId: thread.triggerSessionId,
    lastEventId: thread.lastEventId,
  });

  if (thread.messages.length > 0) {
    askStore.hydrateThread({
      ...thread,
      reelId: id,
    });
  }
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
      agentStage.resetForReel();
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
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="border-border flex items-center border-b px-4 py-3.5">
      <h2 class="text-foreground m-0 text-sm font-semibold">AI Chat</h2>
    </div>

    <div
      ref="threadRef"
      class="scrollbar-overlay min-h-0 flex-1 overflow-y-auto overflow-anchor-none px-4 py-4 scroll-pt-6"
      :class="[
        threadReady ? undefined : 'invisible',
        scrollbarActive ? 'is-scrolling' : undefined,
      ]"
      @wheel.passive="revealScrollbar"
      @touchmove.passive="revealScrollbar"
    >
      <TransitionGroup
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
              <ChatToolProgress
                v-if="message.pending && toolProgress.length > 0"
                :items="toolProgress"
              />
              <ThinkingReasoning
                v-if="message.pending || message.reasoning"
                :reasoning="message.reasoning"
                :pending="message.pending && !message.text"
                :elapsed-seconds="message.reasoningSeconds"
              />
              <ChatMessageParts
                v-if="message.parts.length > 0"
                :parts="message.parts"
              >
                <template #starter-chips="{ chips }">
                  <ChatStarterChips
                    :chips="chips"
                    :disabled="isAwaitingAgent"
                    @select="onStarterChip"
                  />
                </template>
              </ChatMessageParts>
              <ChatUnderstandPipeline
                v-if="messageHasBriefing(message)"
                :clip-count="briefingClipCount"
                :is-transcribing="isTranscribing"
                :has-speech="speechLineCount > 0"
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
      <ChatStarterChips
        v-if="starterChips.length > 0 && !isAwaitingAgent"
        class="mb-2 px-1"
        :chips="starterChips"
        @select="onStarterChip"
      />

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
          placeholder="Ask for a change..."
          aria-label="Message"
          class="chat-composer-field"
          :disabled="composerDisabled"
          @keydown="onComposerKeydown"
        />

        <div class="flex items-center justify-end">
          <v-btn
            icon
            variant="flat"
            rounded="circle"
            size="small"
            class="bg-foreground/10"
            :color="canSend ? 'primary' : 'foreground/10'"
            aria-label="Send"
            :disabled="!canSend"
            @click="submitComposer()"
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
