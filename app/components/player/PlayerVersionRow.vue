<script setup lang="ts">
import { versionByline, type PlayerVersion } from "~/features/review/player";

/** One version: thumbnail, "V2 Codex Latest", then "Codex · yesterday · 1:02". */
defineProps<{
  version: PlayerVersion;
  /** The version on screen: white-outlined thumbnail. */
  playing: boolean;
  /** Versions tab: the playing row starts its second line with a bold "Playing". */
  showPlaying?: boolean;
  size?: "menu" | "panel";
}>();
</script>

<template>
  <span class="flex min-w-0 flex-1 items-center gap-3">
    <span
      class="relative shrink-0 overflow-hidden bg-well aspect-[9/16]"
      :class="[
        size === 'panel' ? 'w-[34px] rounded-chrome-xs' : 'w-7 rounded-[5px]',
        playing ? 'shadow-[0_0_0_2px_var(--av-fg)]' : '',
      ]"
    >
      <img v-if="version.coverUrl" :src="version.coverUrl" alt="" class="absolute inset-0 size-full object-cover" draggable="false" />
    </span>
    <span class="flex min-w-0 flex-1 flex-col leading-[1.35]">
      <span class="flex min-w-0 items-center gap-1.5 text-[13px]">
        <span class="shrink-0 font-semibold text-fg">{{ version.label }}</span>
        <span v-if="version.madeBy" class="truncate text-fg-4">{{ version.madeBy.name }}</span>
        <span
          v-if="version.isLatest && !version.isOriginal"
          class="flex h-[18px] shrink-0 items-center rounded-[5px] bg-ok/12 px-1.5 text-[11px] font-semibold text-ok"
        >
          Latest
        </span>
      </span>
      <span class="truncate text-xs text-fg-4">
        <template v-if="showPlaying && playing"><span class="font-semibold text-fg">Playing</span> · </template>{{ versionByline(version) }}
      </span>
    </span>
  </span>
</template>
