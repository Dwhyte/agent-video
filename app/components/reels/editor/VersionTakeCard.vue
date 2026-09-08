<script setup lang="ts">
import { computed } from 'vue'

import { formatClipDuration } from '~/lib/ingest-labels'
import { VERSION_CARD_HEIGHT, VERSION_CARD_WIDTH } from '~/lib/reels/versionRow'

const props = defineProps<{
  name: string
  durationSeconds: number | null
  posterUrl?: string | null
  inCut?: boolean | null
  overlayText?: string | null
  shimmer?: boolean
}>()

const durationLabel = computed(() => formatClipDuration(props.durationSeconds))

const showChip = computed(
  () => props.inCut !== null && props.inCut !== undefined,
)

const chipLabel = computed(() => (props.inCut ? 'in the cut' : 'left out'))
</script>

<template>
  <div class="flex-none" :style="{ width: `${VERSION_CARD_WIDTH}px` }">
    <div
      class="relative overflow-hidden rounded-xl"
      :class="[
        inCut === false
          ? 'version-take-out'
          : inCut === true
            ? 'version-take-in'
            : 'version-take-neutral',
      ]"
      :style="{ width: `${VERSION_CARD_WIDTH}px`, height: `${VERSION_CARD_HEIGHT}px` }"
    >
      <div v-if="shimmer" class="version-take-shimmer absolute inset-0" />

      <template v-else>
        <img
          v-if="posterUrl"
          :src="posterUrl"
          :alt="name"
          class="absolute inset-0 size-full object-cover"
          :class="{ 'opacity-45': inCut === false }"
        />
        <div
          v-else
          class="version-take-gradient absolute inset-0"
          :class="{ 'opacity-45': inCut === false }"
        />
      </template>

      <v-chip
        v-if="showChip"
        size="x-small"
        variant="flat"
        label
        :ripple="false"
        class="absolute left-1.5 top-1.5 font-semibold"
        :class="
          inCut ? 'bg-primary/10 text-primary' : 'bg-background text-muted-foreground'
        "
      >
        {{ chipLabel }}
      </v-chip>

      <div
        v-if="overlayText"
        class="pointer-events-none absolute inset-x-3 top-[56%] flex justify-center"
        :class="{ 'opacity-50': inCut === false }"
      >
        <span
          class="max-w-full truncate rounded-md bg-[#0c0c169e] px-2 py-0.5 text-center text-xs font-semibold tracking-wide text-white"
        >
          {{ overlayText }}
        </span>
      </div>

      <div
        class="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1.5 rounded-lg bg-white/95 px-[7px] py-1 text-[11.5px] font-medium shadow-sm"
        :class="inCut === false ? 'text-muted-foreground' : 'text-foreground'"
      >
        <span class="min-w-0 truncate">{{ name }}</span>
        <span
          v-if="durationLabel"
          class="ml-auto flex-none font-mono text-[11px] opacity-80"
        >
          {{ durationLabel }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.version-take-in {
  box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--primary) 30%, transparent);
}

.version-take-out,
.version-take-neutral {
  box-shadow: inset 0 0 0 1px rgb(26 26 34 / 0.08);
}

.version-take-gradient {
  background: linear-gradient(
    180deg,
    color-mix(in oklab, var(--muted) 92%, var(--foreground)),
    color-mix(in oklab, var(--muted) 78%, var(--foreground))
  );
}

.version-take-shimmer {
  background: linear-gradient(
    90deg,
    color-mix(in oklab, var(--muted) 90%, transparent) 0%,
    var(--background) 50%,
    color-mix(in oklab, var(--muted) 90%, transparent) 100%
  );
  background-size: 220px 100%;
  animation: version-take-shim 1.1s linear infinite;
}

@keyframes version-take-shim {
  0% {
    background-position: 140% 0;
  }

  100% {
    background-position: -40% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .version-take-shimmer {
    animation: none;
  }
}
</style>
