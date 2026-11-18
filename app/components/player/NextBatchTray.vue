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
  /**
   * Phone (10d): the shell's floating send pill lands on this row, so the button here is an
   * invisible placeholder of the same size.
   */
  phone?: boolean;
  /** Phone: bar is the dark strip under the video (sheet closed), sheet is the open sheet. */
  tone?: "bar" | "sheet";
  /** Clearing every waiting note is in flight. */
  clearing?: boolean;
}>();

const emit = defineEmits<{
  send: [];
  pick: [];
  remove: [checkId: string];
  seek: [seconds: number];
  clear: [];
}>();

const open = ref(false);
const count = computed(() => props.queue.length);
const countLabel = computed(() => (count.value === 1 ? "1 note" : `${count.value} notes`));
const summary = computed(() => props.queue.map((note) => `${formatTimestamp(note.timeSeconds)} ${note.text}`).join(" · "));
const sendLabel = computed(() => `Send ${countLabel.value} to ${props.agentName}`);
const bar = computed(() => props.tone === "bar");

// × clears the whole batch, so it asks once: the first tap turns it into "Clear all".
const confirming = ref(false);
let confirmTimer: ReturnType<typeof setTimeout> | undefined;

function clearAll(): void {
  if (!confirming.value) {
    confirming.value = true;
    clearTimeout(confirmTimer);
    confirmTimer = setTimeout(() => (confirming.value = false), 3000);
    return;
  }

  clearTimeout(confirmTimer);
  confirming.value = false;
  emit("clear");
}

onBeforeUnmount(() => clearTimeout(confirmTimer));
</script>

<template>
  <div v-if="phone" class="flex flex-col border-t px-1" :class="bar ? 'border-[var(--av-rv-bar-ring)] pt-1' : 'border-hairline pt-2.5 pb-0.5'">
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        class="flex min-h-10 min-w-0 flex-1 flex-col justify-center pr-1 text-left leading-[1.3]"
        :class="bar ? 'text-[var(--av-rv-bar-fg)]' : 'text-fg'"
        :aria-expanded="open"
        @click="open = !open"
      >
        <span class="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
          {{ first ? "First batch" : "Next batch" }} · {{ countLabel }}
          <UIcon :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'" class="size-[13px] text-[#8a8a8a]" />
        </span>
        <span class="max-w-full truncate text-xs" :class="needsAgent && !open ? 'text-warn' : bar ? 'text-[var(--av-rv-bar-hint)]' : 'text-fg-3'">
          {{ open ? "Not sent yet" : needsAgent ? "Waiting for an agent" : summary }}
        </span>
      </button>
      <button
        type="button"
        :aria-label="confirming ? `Clear all ${countLabel}` : `Remove all ${countLabel}`"
        :disabled="clearing"
        class="flex h-11 shrink-0 items-center justify-center outline-none disabled:opacity-60"
        @click="clearAll"
      >
        <span
          class="flex h-8 items-center justify-center gap-1 overflow-hidden rounded-full text-xs font-semibold whitespace-nowrap transition-[width,background-color,color] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
          :class="[
            confirming ? 'w-[82px] bg-[#dc2626] text-white' : 'w-8',
            !confirming && (bar ? 'bg-[var(--av-rv-bar-chip)] text-[var(--av-rv-bar-chip-fg)]' : 'bg-[var(--av-rv-btn)] text-fg-3'),
          ]"
        >
          <UIcon :name="clearing ? 'i-lucide-loader-circle' : 'i-lucide-x'" class="size-3.5 shrink-0" :class="clearing ? 'animate-spin' : ''" />
          <span v-if="confirming">Clear all</span>
        </span>
      </button>
      <span class="flex h-11 shrink-0 items-center" aria-hidden="true">
        <span
          data-pill-slot
          class="invisible flex items-center gap-1.5 text-xs font-bold tabular-nums"
          :class="bar ? 'h-[30px] pr-[11px] pl-[9px]' : 'h-8 pr-3 pl-2.5'"
        >
          <UIcon :name="needsAgent ? 'i-lucide-user-round' : 'i-lucide-send'" class="size-3" />{{ count }}
        </span>
      </span>
    </div>
    <div class="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]" :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
      <div class="min-h-0 overflow-hidden">
        <div class="flex max-h-[150px] flex-col overflow-y-auto" :inert="!open || undefined">
          <div v-for="note in queue" :key="note.id" class="flex min-h-11 items-center gap-2.5">
            <button type="button" class="w-10 shrink-0 text-left text-[13px] text-[#8a8a8a] tabular-nums" @click="emit('seek', note.timeSeconds)">
              {{ formatTimestamp(note.timeSeconds) }}
            </button>
            <span class="min-w-0 flex-1 text-sm" :class="bar ? 'text-[var(--av-rv-bar-fg)]' : 'text-fg'">
              {{ note.text }}<span class="text-xs text-[var(--av-rv-bar-hint)]"> · {{ note.versionLabel }}</span>
            </span>
            <button
              type="button"
              aria-label="Remove note"
              :disabled="removing === note.id"
              class="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-[#8a8a8a]"
              @click="emit('remove', note.id)"
            >
              <UIcon name="i-lucide-x" class="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div v-else class="mx-3 mb-2 flex flex-col gap-2 border-t border-line pt-2.5 pr-0.5 pl-1 lg:mx-0 lg:mb-0 lg:border-hairline lg:px-0.5 lg:pt-3 lg:pb-1">
    <div v-if="needsAgent" class="flex items-center gap-2.5">
      <div class="flex min-w-0 flex-1 flex-col leading-[1.3]">
        <span class="text-xs font-semibold whitespace-nowrap">{{ first ? "First batch" : "Next batch" }} · {{ countLabel }}</span>
        <span class="truncate text-xs text-warn">Waiting for an agent</span>
      </div>
      <button
        type="button"
        class="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-fg px-3.5 text-[13px] font-semibold text-page transition-colors hover:bg-fg-soft lg:h-8 lg:text-xs"
        @click="emit('pick')"
      >
        <UIcon name="i-lucide-user-round" class="size-3.5" />
        Pick agent
      </button>
    </div>
    <div v-else class="flex items-center gap-2.5">
      <button
        type="button"
        class="flex min-w-0 flex-1 flex-col gap-0.5 text-left leading-[1.3]"
        :aria-expanded="open"
        @click="open = !open"
      >
        <span class="flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
          {{ first ? "First batch" : "Next batch" }} · {{ countLabel }}
          <UIcon :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'" class="size-3.5 text-fg-4" />
        </span>
        <span class="min-w-0 truncate text-xs text-fg-3">{{ open ? "Not sent yet" : summary }}</span>
      </button>
      <UTooltip :text="sendLabel" :content="{ side: 'top', align: 'end' }">
        <button
          type="button"
          :aria-label="sendLabel"
          :disabled="sending"
          class="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-fg pr-3 pl-[11px] text-[13px] font-bold text-page transition-opacity disabled:opacity-60 lg:h-7 lg:pr-2.5 lg:pl-[9px] lg:text-xs"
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
          class="w-9 shrink-0 text-left text-xs text-fg-4 tabular-nums hover:text-fg"
          @click="emit('seek', note.timeSeconds)"
        >
          {{ formatTimestamp(note.timeSeconds) }}
        </button>
        <span class="min-w-0 flex-1 text-[13px] text-fg-2">
          {{ note.text }}<span class="text-[11px] text-fg-5"> · {{ note.versionLabel }}</span>
        </span>
        <button
          type="button"
          aria-label="Remove note"
          :disabled="removing === note.id"
          class="flex size-11 shrink-0 items-center justify-center rounded-[6px] text-fg-4 hover:text-fg lg:size-[22px]"
          @click="emit('remove', note.id)"
        >
          <UIcon name="i-lucide-x" class="size-3" />
        </button>
      </div>
    </div>
  </div>
</template>
