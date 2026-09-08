<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

import IngestClipCard from '~/components/reels/ingest/IngestClipCard.vue'
import { ingestCountLabel } from '~/lib/ingest-labels'
import { useReelIngestStore } from '~/stores/reelIngest'

const ingest = useReelIngestStore()
const { clips, readCount, totalCount, stage } = storeToRefs(ingest)

const countLabel = computed(() => ingestCountLabel(readCount.value, totalCount.value))
</script>

<template>
  <section class="flex flex-col gap-[11px]">
    <div class="flex items-center gap-[9px]">
      <span class="text-foreground text-[13.5px] font-semibold">Your clips</span>
      <span
        v-if="countLabel"
        class="bg-primary/10 text-primary rounded-md px-2 py-0.5 text-[11.5px] font-semibold"
      >
        {{ countLabel }}
      </span>
      <span
        v-if="stage === 'deciding'"
        class="text-primary flex items-center gap-[7px] text-xs font-medium"
      >
        <span class="ingest-spinner" aria-hidden="true" />
        Working out which takes carry the reel
      </span>
    </div>

    <div class="ingest-strip-scroll overflow-x-auto overflow-y-hidden pb-0.5">
      <div class="flex gap-2.5">
        <IngestClipCard
          v-for="(clip, index) in clips"
          :key="`${clip.id}-${clip.sort}`"
          :clip="clip"
          :style="{ animationDelay: `${index * 40}ms` }"
          class="ingest-card-rise"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.ingest-strip-scroll {
  scrollbar-width: none;
}

.ingest-strip-scroll::-webkit-scrollbar {
  display: none;
}

.ingest-spinner {
  width: 11px;
  height: 11px;
  flex: none;
  border: 2px solid color-mix(in oklab, var(--primary) 30%, transparent);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: ingest-spin 0.7s linear infinite;
}

.ingest-card-rise {
  animation: ingest-rise 0.3s ease-out both;
}

@keyframes ingest-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ingest-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ingest-spinner,
  .ingest-card-rise {
    animation: none;
  }
}
</style>
