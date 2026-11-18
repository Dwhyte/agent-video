<script setup lang="ts">
import { fileExtension, type PlayerVersion } from "~/features/review/player";

/** Phone review header (10d): Name · V2 ⌄ (opens Versions), MP4, ⋮ (opens Info) and ✕. */
defineProps<{
  projectName: string;
  projectTo: string;
  playing: PlayerVersion | null;
  downloading: boolean;
}>();

const emit = defineEmits<{
  versions: [];
  download: [];
  info: [];
}>();

const square = "flex size-[34px] items-center justify-center rounded-[9px] bg-[var(--av-rv-head-btn)] text-fg";
</script>

<template>
  <div class="flex h-[52px] shrink-0 items-center gap-0.5 border-b border-[var(--av-rv-head-line)] px-2.5">
    <button
      type="button"
      class="flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-[10px] px-2 text-left text-[15px] active:bg-[var(--av-rv-head-btn)]"
      :aria-label="`${projectName}, ${playing?.label ?? ''}. Versions`"
      @click="emit('versions')"
    >
      <span class="truncate font-semibold">{{ projectName }}</span>
      <span v-if="playing" class="shrink-0 whitespace-nowrap text-[#8a8a8a]">· {{ playing.label }}</span>
      <UIcon name="i-lucide-chevron-down" class="size-4 shrink-0 text-[#8a8a8a]" />
    </button>
    <button
      v-if="playing"
      type="button"
      :aria-label="`Download ${fileExtension(playing)}`"
      :disabled="downloading"
      class="flex h-11 shrink-0 items-center px-1"
      @click="emit('download')"
    >
      <span class="flex h-[34px] items-center gap-1.5 rounded-[9px] bg-[#0011ff] pr-[11px] pl-[9px] text-[13px] font-semibold text-white">
        <UIcon :name="downloading ? 'i-lucide-loader-circle' : 'i-lucide-download'" class="size-[15px]" :class="downloading ? 'animate-spin' : ''" />
        {{ fileExtension(playing) }}
      </span>
    </button>
    <button type="button" aria-label="More" class="flex h-11 w-10 shrink-0 items-center justify-center" @click="emit('info')">
      <span :class="square"><UIcon name="i-lucide-ellipsis-vertical" class="size-[17px]" /></span>
    </button>
    <NuxtLink :to="projectTo" aria-label="Close" class="flex h-11 w-10 shrink-0 items-center justify-center no-underline">
      <span :class="square"><UIcon name="i-lucide-x" class="size-[18px]" /></span>
    </NuxtLink>
  </div>
</template>
