<script setup lang="ts">
import { computed } from 'vue'

import { formatTimestamp } from '~/lib/mediaUpload'
import { VERSION_CARD_HEIGHT, VERSION_CARD_WIDTH } from '~/lib/reels/versionRow'

const props = defineProps<{
  versionTag: string
  durationSeconds: number
  receipt: string | null
  posterUrl: string | null
}>()

const durationLabel = computed(() => formatTimestamp(props.durationSeconds))
</script>

<template>
  <section class="flex flex-col gap-3 opacity-90">
    <div class="flex flex-wrap items-center gap-[9px]">
      <span
        class="bg-muted text-muted-foreground flex-none rounded-md px-2 py-[3px] font-mono text-xs font-medium"
      >
        {{ versionTag }}
      </span>
      <span
        class="bg-muted text-muted-foreground inline-flex h-[22px] flex-none items-center gap-1.5 whitespace-nowrap rounded-md px-[9px] text-[11.5px] font-semibold"
      >
        <span class="bg-muted-foreground size-1.5 flex-none rounded-full" />
        Earlier cut
      </span>
      <span class="text-muted-foreground font-mono text-xs font-medium">
        {{ durationLabel }}
      </span>
      <span v-if="receipt" class="text-muted-foreground flex-none text-[12.5px]">
        {{ receipt }}
      </span>
    </div>

    <div class="flex items-start gap-2.5">
      <div
        class="relative flex-none overflow-hidden rounded-xl"
        :style="{ width: `${VERSION_CARD_WIDTH}px`, height: `${VERSION_CARD_HEIGHT}px` }"
      >
        <img v-if="posterUrl" :src="posterUrl" alt="" class="size-full object-cover" />
        <div v-else class="version-earlier-gradient size-full" />
        <div
          class="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-[rgb(12_12_16/0.55)] to-transparent"
        />
        <span
          class="pointer-events-none absolute bottom-2 left-[9px] font-mono text-[11.5px] font-medium text-white"
          style="text-shadow: 0 1px 3px rgb(0 0 0 / 0.5)"
        >
          {{ durationLabel }}
        </span>
        <span
          class="pointer-events-none absolute bottom-2 right-[9px] font-mono text-[11.5px] font-medium text-white/80"
          style="text-shadow: 0 1px 3px rgb(0 0 0 / 0.5)"
        >
          {{ versionTag }}
        </span>
      </div>
      <div
        class="bg-muted mt-6 h-[180px] w-3 flex-none rounded-full opacity-40"
        aria-hidden="true"
      />
    </div>
  </section>
</template>

<style scoped>
.version-earlier-gradient {
  background: linear-gradient(
    180deg,
    color-mix(in oklab, var(--muted) 92%, var(--foreground)),
    color-mix(in oklab, var(--muted) 78%, var(--foreground))
  );
  box-shadow: inset 0 0 0 1px rgb(26 26 34 / 0.08);
}
</style>
