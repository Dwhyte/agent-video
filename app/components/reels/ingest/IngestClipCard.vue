<script setup lang="ts">
import { computed } from 'vue'

import IconifyIcon from '~/components/IconifyIcon.vue'
import { formatClipDuration } from '~/lib/ingest-labels'
import type { IngestClipCard } from '~/stores/reelIngest'

const CARD_WIDTH = 152
const CARD_HEIGHT = Math.round((CARD_WIDTH * 16) / 9)

const props = defineProps<{
  clip: IngestClipCard
}>()

const uploadPercent = computed(() => {
  if (props.clip.sizeBytes <= 0) {
    return 0
  }

  return Math.min(
    100,
    Math.round((props.clip.bytesReceived / props.clip.sizeBytes) * 100),
  )
})

const posterSrc = computed(() => props.clip.posterUrl ?? props.clip.previewUrl)

const durationLabel = computed(() =>
  formatClipDuration(props.clip.durationSeconds),
)

const isDone = computed(() => props.clip.ingestState === 'read')

const isListening = computed(
  () =>
    props.clip.ingestState === 'stored'
    || props.clip.ingestState === 'reading',
)

const isLoading = computed(
  () =>
    props.clip.ingestState === 'queued'
    || props.clip.ingestState === 'uploading',
)

const isFailed = computed(() => props.clip.ingestState === 'failed')

const captionLine = computed(() => {
  if (isFailed.value) {
    return props.clip.error ?? 'Could not read this one'
  }

  if (!isDone.value) {
    return ''
  }

  const text = props.clip.transcript?.trim() ?? ''

  return text !== '' ? text : 'No words in this one'
})

const markIcon = computed(() => {
  if (isDone.value) {
    return 'lucide:check'
  }

  if (isListening.value) {
    return 'lucide:scan-eye'
  }

  if (isFailed.value) {
    return 'lucide:triangle-alert'
  }

  return 'lucide:arrow-up'
})
</script>

<template>
  <div
    class="relative flex-none"
    :style="{ width: `${CARD_WIDTH}px` }"
    :data-ingest-state="clip.ingestState"
  >
    <div
      class="relative overflow-hidden rounded-xl"
      :class="isDone ? 'ingest-face-done' : 'ingest-face-plain'"
      :style="{ width: `${CARD_WIDTH}px`, height: `${CARD_HEIGHT}px` }"
    >
      <div v-if="isLoading" class="ingest-shimmer absolute inset-0" />

      <template v-else>
        <img
          v-if="isDone && posterSrc"
          :src="posterSrc"
          :alt="clip.name"
          class="absolute inset-0 size-full object-cover"
        />
        <div v-else class="ingest-face-gradient absolute inset-0" />
      </template>

      <div
        class="absolute left-1.5 top-1.5 grid size-5 place-items-center rounded-md shadow-sm"
        :class="[
          isDone ? 'bg-primary/10 text-primary' : 'bg-white/90',
          isFailed ? 'text-destructive' : isDone ? '' : 'text-muted-foreground',
        ]"
      >
        <IconifyIcon :name="markIcon" class="size-[13px]" />
      </div>

      <div
        v-if="clip.ingestState === 'uploading' || clip.ingestState === 'queued'"
        class="absolute inset-x-2 bottom-2 flex flex-col gap-1"
      >
        <div class="bg-foreground/10 h-[3px] overflow-hidden rounded-full">
          <div
            class="bg-primary h-full rounded-full transition-[width] duration-200"
            :style="{ width: `${uploadPercent}%` }"
          />
        </div>
        <span class="text-primary font-mono text-[11px] font-semibold">
          {{ uploadPercent }}%
        </span>
      </div>

      <div
        v-else-if="isListening"
        class="ingest-listening text-primary absolute inset-x-2 bottom-2 flex items-center gap-1.5 rounded-lg bg-white/90 px-[7px] py-1 text-[11px] font-medium"
      >
        <IconifyIcon name="lucide:audio-lines" class="size-[13px] flex-none" />
        Listening
      </div>

      <div
        v-else-if="isDone || isFailed"
        class="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1.5 rounded-lg bg-white/95 px-[7px] py-1 text-[11.5px] font-medium shadow-sm"
        :class="isFailed ? 'text-destructive' : 'text-foreground'"
      >
        <span class="min-w-0 truncate">{{ clip.name }}</span>
        <span
          v-if="durationLabel"
          class="ml-auto flex-none font-mono text-[11px] opacity-80"
        >
          {{ durationLabel }}
        </span>
      </div>
    </div>

    <div
      class="truncate px-0.5 pt-1.5 text-[11px] leading-[1.35] transition-opacity duration-300"
      :class="[
        isFailed ? 'text-destructive' : 'text-muted-foreground',
        captionLine ? 'opacity-100' : 'opacity-0',
      ]"
    >
      {{ captionLine || '\u00a0' }}
    </div>
  </div>
</template>

<style scoped>
.ingest-face-done {
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--primary) 30%, transparent);
}

.ingest-face-plain {
  box-shadow: inset 0 0 0 1px rgb(26 26 34 / 0.08);
}

.ingest-face-gradient {
  background: linear-gradient(
    180deg,
    color-mix(in oklab, var(--muted) 92%, var(--foreground)),
    color-mix(in oklab, var(--muted) 78%, var(--foreground))
  );
}

.ingest-shimmer {
  background: linear-gradient(
    90deg,
    color-mix(in oklab, var(--muted) 90%, transparent) 0%,
    var(--background) 50%,
    color-mix(in oklab, var(--muted) 90%, transparent) 100%
  );
  background-size: 220px 100%;
  animation: ingest-shim 1.1s linear infinite;
}

.ingest-listening {
  animation: ingest-pulse 1.2s ease-in-out infinite;
}

@keyframes ingest-shim {
  0% {
    background-position: 140% 0;
  }

  100% {
    background-position: -40% 0;
  }
}

@keyframes ingest-pulse {
  0%,
  100% {
    opacity: 0.55;
  }

  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ingest-shimmer,
  .ingest-listening {
    animation: none;
  }
}
</style>
