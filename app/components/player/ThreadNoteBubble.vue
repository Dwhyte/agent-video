<script setup lang="ts">
import type { ThreadNote } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";

defineProps<{ label: string; notes: ThreadNote[] }>();
const emit = defineEmits<{ seek: [seconds: number] }>();
</script>

<template>
  <div class="flex justify-end">
    <div class="flex max-w-[290px] flex-col gap-[5px] rounded-[12px_12px_4px_12px] bg-[#1f1f1f] px-3 py-2.5 lg:max-w-[440px] lg:gap-1.5 lg:bg-[#1a1a1a] lg:px-3.5 lg:py-3">
      <span class="text-[11px] text-[#737373]">{{ label }}</span>
      <div v-for="note in notes" :key="note.id" class="flex items-baseline gap-2 lg:gap-2.5">
        <button
          type="button"
          class="shrink-0 text-xs text-[#8a8a8a] tabular-nums hover:text-[#fafafa]"
          :aria-label="`Jump to ${formatTimestamp(note.timeSeconds)}`"
          @click="emit('seek', note.timeSeconds)"
        >
          {{ formatTimestamp(note.timeSeconds) }}
        </button>
        <span class="text-xs lg:text-[13px]">{{ note.text }}</span>
      </div>
    </div>
  </div>
</template>
