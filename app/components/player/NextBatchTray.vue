<script setup lang="ts">
import type { QueuedNote } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";

const props = defineProps<{
  queue: QueuedNote[];
  agentName: string;
  sending: boolean;
  removing: string | null;
  /** No round has gone out yet. */
  first: boolean;
  /** No agent picked: the notes wait and the button picks one instead of sending. */
  needsAgent: boolean;
}>();

const emit = defineEmits<{
  send: [];
  pick: [];
  remove: [checkId: string];
  seek: [seconds: number];
}>();

const open = ref(false);
const count = computed(() => props.queue.length);
const countLabel = computed(() => (count.value === 1 ? "1 note" : `${count.value} notes`));
const summary = computed(() => props.queue.map((note) => `${formatTimestamp(note.timeSeconds)} ${note.text}`).join(" · "));
const sendLabel = computed(() => `Send ${countLabel.value} to ${props.agentName}`);
</script>

<template>
  <div class="mx-3 mb-2 flex flex-col gap-2 border-t border-[#222222] pt-2.5 pr-0.5 pl-1 lg:mx-0 lg:mb-0 lg:border-[#1c1c1c] lg:px-0.5 lg:pt-3 lg:pb-1">
    <div v-if="needsAgent" class="flex items-center gap-2.5">
      <div class="flex min-w-0 flex-1 flex-col leading-[1.3]">
        <span class="text-xs font-semibold whitespace-nowrap">{{ first ? "First batch" : "Next batch" }} · {{ countLabel }}</span>
        <span class="truncate text-xs text-[#facc15]">Waiting for an agent</span>
      </div>
      <button
        type="button"
        class="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#fafafa] px-3.5 text-[13px] font-semibold text-[#0a0a0a] transition-colors hover:bg-[#e5e5e5] lg:h-8 lg:text-xs"
        @click="emit('pick')"
      >
        <UIcon name="i-lucide-user-round" class="size-3.5" />
        Pick agent
      </button>
    </div>
    <div v-else class="flex items-center gap-2.5">
      <button
        type="button"
        class="flex min-w-0 flex-1 flex-col text-left leading-[1.3] lg:flex-row lg:items-center lg:gap-2"
        :aria-expanded="open"
        @click="open = !open"
      >
        <span class="flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
          {{ first ? "First batch" : "Next batch" }} · {{ countLabel }}
          <UIcon :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'" class="size-3.5 text-[#737373]" />
        </span>
        <span class="min-w-0 truncate text-xs text-[#a3a3a3] lg:text-[11px] lg:text-[#737373]">{{ open ? "Not sent yet" : summary }}</span>
      </button>
      <UTooltip :text="sendLabel" :content="{ side: 'top', align: 'end' }">
        <button
          type="button"
          :aria-label="sendLabel"
          :disabled="sending"
          class="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#fafafa] pr-3 pl-[11px] text-[13px] font-bold text-[#0a0a0a] transition-opacity disabled:opacity-60 lg:h-7 lg:pr-2.5 lg:pl-[9px] lg:text-xs"
          @click="emit('send')"
        >
          <UIcon :name="sending ? 'i-lucide-loader-circle' : 'i-lucide-send'" class="size-3.5 lg:size-[13px]" :class="sending ? 'animate-spin' : ''" />
          {{ count }}
        </button>
      </UTooltip>
    </div>
    <div v-if="open && !needsAgent" class="flex max-h-48 flex-col gap-1 overflow-y-auto">
      <div v-for="note in queue" :key="note.id" class="flex items-center gap-2.5">
        <button
          type="button"
          class="w-9 shrink-0 text-left text-xs text-[#737373] tabular-nums hover:text-[#fafafa]"
          @click="emit('seek', note.timeSeconds)"
        >
          {{ formatTimestamp(note.timeSeconds) }}
        </button>
        <span class="min-w-0 flex-1 text-[13px] text-[#d4d4d4]">
          {{ note.text }}<span class="text-[11px] text-[#525252]"> · {{ note.versionLabel }}</span>
        </span>
        <button
          type="button"
          aria-label="Remove note"
          :disabled="removing === note.id"
          class="flex size-11 shrink-0 items-center justify-center rounded-[6px] text-[#737373] hover:text-[#fafafa] lg:size-[22px]"
          @click="emit('remove', note.id)"
        >
          <UIcon name="i-lucide-x" class="size-3" />
        </button>
      </div>
    </div>
  </div>
</template>
