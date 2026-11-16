<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import PlayerSpinner from "~/components/player/PlayerSpinner.vue";
import StreamText from "~/components/player/StreamText.vue";
import type { BatchStatus } from "~/features/review/batchStatus";
import type { PlayerAgent } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";
import { streamMs } from "~/lib/streamText";

const props = defineProps<{
  agent: PlayerAgent;
  status: BatchStatus;
  targetLabel: string;
  started: string;
  canCopy: boolean;
  retrying: boolean;
  /** Just arrived: stream the words in. */
  stream?: boolean;
}>();

const pushedText = computed(() => `${props.agent.name} picks the notes up on its own.`);
const handoffText = computed(() => `Evie can't message ${props.agent.name} directly. Paste the handoff in any ${props.agent.name} chat and it fetches the notes.`);
const failedText = computed(() => `Couldn't reach ${props.agent.name}. The notes weren't delivered, and nothing was lost.`);

// Only the arrival streams; status changes after that just show.
const streaming = props.stream === true;
const after = streaming ? { animationDelay: `${streamMs(handoffText.value)}ms` } : undefined;

const emit = defineEmits<{
  copy: [];
  retry: [];
  seek: [seconds: number];
}>();
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <!-- Same header as every other message: who, then where things stand. -->
    <div class="flex items-center gap-2" :class="{ 'stream-head': streaming }">
      <span class="flex size-5 shrink-0 items-center justify-center"><AgentMark :kind="agent.kind" size="well" /></span>
      <span class="text-[13px] font-semibold text-fg">{{ agent.name }}</span>
      <span v-if="status.stage === 'waiting'" class="flex items-center gap-1.5 text-[11px] text-fg-4">
        <PlayerSpinner tone="muted" :size="11" />
        {{ status.pushed ? "Sending" : "Waiting" }}
      </span>
      <span v-else-if="status.stage === 'failed'" class="text-[11px] text-bad">Not delivered</span>
      <span v-else-if="started" class="text-[11px] text-fg-4">Started {{ started }}</span>
    </div>

    <!-- Sent, not picked up yet. Only get_review_batch moves this on. -->
    <div v-if="status.stage === 'waiting'" class="flex flex-col gap-3">
      <span v-if="status.pushed" class="text-sm leading-[1.5] text-pretty text-fg-3">
        <StreamText :text="pushedText" :stream="streaming" />
      </span>
      <template v-else>
        <span class="max-w-[440px] text-sm leading-[1.5] text-pretty text-fg-3">
          <StreamText :text="handoffText" :stream="streaming" />
        </span>
        <button
          v-if="canCopy"
          type="button"
          class="flex h-9 items-center gap-1.5 self-start rounded-chrome bg-subtle px-2.5 text-xs font-medium text-fg-2 transition-colors hover:bg-line hover:text-fg lg:h-[30px]"
          :class="{ 'stream-after': streaming }"
          :style="after"
          @click="emit('copy')"
        >
          <UIcon name="i-lucide-copy" class="size-[13px] text-fg-3" />
          Copy and open {{ agent.name }}
        </button>
      </template>
    </div>

    <div v-else-if="status.stage === 'failed'" class="flex flex-col gap-3">
      <span class="text-sm leading-[1.5] text-fg-3"><StreamText :text="failedText" :stream="streaming" /></span>
      <UButton
        type="button"
        color="neutral"
        variant="outline"
        size="sm"
        class="self-start rounded-chrome"
        :loading="retrying"
        @click="emit('retry')"
      >
        Try again
      </UButton>
    </div>

    <!-- Working: one row per note, then the upload. Every row is a real MCP call. -->
    <div v-else class="flex flex-col gap-2.5 pt-0.5" :class="{ 'stream-after': streaming }">
  <div class="flex flex-col gap-2.5">
      <div v-for="note in status.notes" :key="note.id" class="flex gap-2 lg:gap-2.5" :class="note.step === 'done' ? '' : 'items-center'">
        <UIcon v-if="note.step === 'done'" name="i-lucide-check" class="mt-0.5 size-3 shrink-0 text-ok" />
        <PlayerSpinner v-else-if="note.step === 'checking'" :size="13" />
        <UIcon v-else-if="note.step === 'missed'" name="i-lucide-minus" class="size-3 shrink-0 text-fg-4" />
        <UIcon v-else name="i-lucide-circle" class="size-3 shrink-0 text-fg-5" />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="text-xs lg:text-[13px]" :class="note.step === 'pending' ? 'text-fg-4' : ''">
            <button type="button" class="mr-1.5 text-fg-4 tabular-nums hover:text-fg" @click="emit('seek', note.timeSeconds)">{{ formatTimestamp(note.timeSeconds) }}</button>{{ note.text }}
          </span>
          <span v-if="note.step === 'done' && note.reply" class="text-xs text-fg-3">{{ note.reply }}</span>
        </div>
        <span v-if="note.step === 'checking'" class="shrink-0 text-xs text-warn">Checking</span>
        <span v-else-if="note.step === 'missed'" class="shrink-0 text-xs text-fg-4">Missed</span>
      </div>
      <div class="flex items-center gap-2 lg:gap-2.5" :class="status.upload === 'pending' ? 'text-fg-5' : ''">
        <UIcon v-if="status.upload === 'done'" name="i-lucide-check" class="size-3 shrink-0 text-ok" />
        <PlayerSpinner v-else-if="status.upload === 'active'" :size="13" />
        <UIcon v-else name="i-lucide-circle" class="size-3 shrink-0" />
        <span class="flex-1 text-xs lg:text-[13px]">Upload {{ targetLabel }}</span>
        <span v-if="status.upload === 'active'" class="text-xs text-warn">Uploading</span>
      </div>
      <div class="relative mt-0.5 h-0.5 max-w-[420px] rounded-[1px] bg-line lg:bg-hairline">
        <div class="absolute inset-y-0 left-0 rounded-[1px] bg-warn-fill transition-[width] duration-500" :style="{ width: `${status.progress * 100}%` }" />
      </div>
      </div>
    </div>
  </div>
</template>
