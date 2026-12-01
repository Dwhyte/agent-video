<script setup lang="ts">
import type { ThreadNote } from "~/features/review/player";
import { useMe } from "~/features/auth/queries";
import { formatTimestamp } from "~/lib/mediaPreview";

/** The person's own notes, laid out like any other chat message: name on top, text below. */
defineProps<{ label: string; notes: ThreadNote[] }>();
const emit = defineEmits<{ seek: [seconds: number] }>();

const { data: me } = useMe();
const name = computed(() => me.value?.name?.trim() || "You");
const initial = computed(() => name.value.charAt(0).toUpperCase());
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="flex items-center gap-2">
      <span class="flex size-5 shrink-0 items-center justify-center rounded-full bg-link/12 text-[10px] leading-none font-semibold text-link dark:bg-line-strong dark:text-fg">
        {{ initial }}
      </span>
      <span class="text-[13px] font-semibold text-fg">{{ name }}</span>
      <span class="truncate text-xs text-fg-4">{{ label }}</span>
    </div>
    <div class="flex flex-col gap-1">
      <div v-for="note in notes" :key="note.id" class="flex items-baseline gap-2.5">
        <button
          type="button"
          class="shrink-0 text-xs text-fg-4 tabular-nums transition-colors hover:text-fg"
          :aria-label="`Jump to ${formatTimestamp(note.timeSeconds)}`"
          @click="emit('seek', note.timeSeconds)"
        >
          {{ formatTimestamp(note.timeSeconds) }}
        </button>
        <span class="min-w-0 text-sm leading-[1.5] text-pretty break-words text-fg">{{ note.text }}</span>
      </div>
    </div>
  </div>
</template>
