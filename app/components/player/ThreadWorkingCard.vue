<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import PlayerSpinner from "~/components/player/PlayerSpinner.vue";
import type { BatchStatus } from "~/features/review/batchStatus";
import type { PlayerAgent } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";

defineProps<{
  agent: PlayerAgent;
  status: BatchStatus;
  targetLabel: string;
  started: string;
  canCopy: boolean;
  retrying: boolean;
}>();

const emit = defineEmits<{
  copy: [];
  retry: [];
  seek: [seconds: number];
}>();
</script>

<template>
  <!-- Sent, not picked up yet. Only get_review_batch moves this on. -->
  <div v-if="status.stage === 'waiting'" class="flex flex-col gap-2.5 pt-0.5">
    <div class="flex items-center gap-2">
      <PlayerSpinner tone="muted" />
      <span class="text-[13px] font-semibold">{{ status.pushed ? `Sending to ${agent.name}` : `Waiting for ${agent.name}` }}</span>
    </div>
    <span v-if="status.pushed" class="text-xs leading-[1.45] text-pretty text-[#a3a3a3]">
      {{ agent.name }} picks the notes up on its own.
    </span>
    <template v-else>
      <span class="max-w-[420px] text-xs leading-[1.45] text-pretty text-[#a3a3a3]">
        Evie can't message {{ agent.name }} directly. Paste the handoff in any {{ agent.name }} chat and it fetches the notes.
      </span>
      <button
        v-if="canCopy"
        type="button"
        class="flex h-11 items-center gap-1.5 self-start rounded-full bg-[#fafafa] px-3.5 text-xs font-semibold text-[#0a0a0a] transition-colors hover:bg-[#e5e5e5] lg:h-9"
        @click="emit('copy')"
      >
        <UIcon name="i-lucide-copy" class="size-[13px]" />
        Copy and open {{ agent.name }}
      </button>
    </template>
  </div>

  <div v-else-if="status.stage === 'failed'" class="flex flex-col gap-2.5 pt-0.5">
    <div class="flex items-center gap-2">
      <UIcon name="i-lucide-circle-alert" class="size-3.5 text-[#f87171]" />
      <span class="text-[13px] font-semibold">Couldn't reach {{ agent.name }}</span>
    </div>
    <span class="text-xs text-[#a3a3a3]">The notes weren't delivered. Nothing was lost.</span>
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
  <div v-else class="flex flex-col gap-2 lg:gap-2.5">
    <div class="flex items-center gap-2 lg:gap-2.5">
      <AgentMark :kind="agent.kind" size="well" />
      <span class="text-xs font-semibold">{{ agent.name }}</span>
      <span v-if="started" class="text-xs text-[#737373] lg:text-[11px]">Started {{ started }}</span>
    </div>
    <div class="flex flex-col gap-[9px] pl-7 lg:gap-2.5">
      <div v-for="note in status.notes" :key="note.id" class="flex gap-2 lg:gap-2.5" :class="note.step === 'done' ? '' : 'items-center'">
        <UIcon v-if="note.step === 'done'" name="i-lucide-check" class="mt-0.5 size-3 shrink-0 text-[#4ade80]" />
        <PlayerSpinner v-else-if="note.step === 'checking'" :size="13" />
        <UIcon v-else-if="note.step === 'missed'" name="i-lucide-minus" class="size-3 shrink-0 text-[#737373]" />
        <UIcon v-else name="i-lucide-circle" class="size-3 shrink-0 text-[#525252]" />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <span class="text-xs lg:text-[13px]" :class="note.step === 'pending' ? 'text-[#737373]' : ''">
            <button type="button" class="mr-1.5 text-[#737373] tabular-nums hover:text-[#fafafa]" @click="emit('seek', note.timeSeconds)">{{ formatTimestamp(note.timeSeconds) }}</button>{{ note.text }}
          </span>
          <span v-if="note.step === 'done' && note.reply" class="text-xs text-[#a3a3a3]">{{ note.reply }}</span>
        </div>
        <span v-if="note.step === 'checking'" class="shrink-0 text-xs text-[#facc15]">Checking</span>
        <span v-else-if="note.step === 'missed'" class="shrink-0 text-xs text-[#737373]">Missed</span>
      </div>
      <div class="flex items-center gap-2 lg:gap-2.5" :class="status.upload === 'pending' ? 'text-[#525252]' : ''">
        <UIcon v-if="status.upload === 'done'" name="i-lucide-check" class="size-3 shrink-0 text-[#4ade80]" />
        <PlayerSpinner v-else-if="status.upload === 'active'" :size="13" />
        <UIcon v-else name="i-lucide-circle" class="size-3 shrink-0" />
        <span class="flex-1 text-xs lg:text-[13px]">Upload {{ targetLabel }}</span>
        <span v-if="status.upload === 'active'" class="text-xs text-[#facc15]">Uploading</span>
      </div>
      <div class="relative mt-0.5 h-0.5 max-w-[420px] rounded-[1px] bg-[#262626] lg:bg-[#1f1f1f]">
        <div class="absolute inset-y-0 left-0 rounded-[1px] bg-[#facc15] transition-[width] duration-500" :style="{ width: `${status.progress * 100}%` }" />
      </div>
    </div>
  </div>
</template>
