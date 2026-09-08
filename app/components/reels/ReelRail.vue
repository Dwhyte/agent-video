<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

import { useReelIngestStore } from '~/stores/reelIngest'

const ingestKinds = new Set([
  'clips_received',
  'clip_read',
  'all_read',
  'version_cut',
])

const ingest = useReelIngestStore()
const { events } = storeToRefs(ingest)

const ingestEvents = computed(() =>
  events.value.filter((event) => ingestKinds.has(event.kind)),
)

function formatOccurredAt(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}
</script>

<template>
  <section v-if="ingestEvents.length > 0" id="av-thread" class="flex flex-col pt-1">
    <ol class="m-0 flex list-none flex-col p-0">
      <li
        v-for="(event, index) in ingestEvents"
        :key="event.id"
        class="chat-rail-row flex gap-2.5 pb-3.5"
      >
        <div class="flex w-4 flex-none flex-col items-center">
          <span v-if="event.pending" class="chat-rail-spinner mt-1" aria-hidden="true" />
          <span
            v-else
            class="bg-primary/30 mt-[5px] size-2 flex-none rounded-full"
            aria-hidden="true"
          />
          <span
            v-if="index < ingestEvents.length - 1"
            class="bg-muted mt-[5px] w-[1.5px] flex-1 rounded-full"
            aria-hidden="true"
          />
        </div>

        <div class="flex min-w-0 flex-1 flex-col gap-[3px]">
          <p class="text-foreground m-0 text-[13px] leading-normal">{{ event.body }}</p>

          <p v-if="event.why" class="text-muted-foreground m-0 text-xs leading-normal">
            {{ event.why }}
          </p>

          <time class="text-muted-foreground font-mono text-[11px]">
            {{ formatOccurredAt(event.occurredAt) }}
          </time>
        </div>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.chat-rail-row {
  animation: chat-rail-rise 0.2s ease-out both;
}

.chat-rail-spinner {
  width: 11px;
  height: 11px;
  flex: none;
  border: 2px solid color-mix(in oklab, var(--primary) 30%, transparent);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: chat-rail-spin 0.7s linear infinite;
}

@keyframes chat-rail-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes chat-rail-rise {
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
  .chat-rail-row,
  .chat-rail-spinner {
    animation: none;
  }
}
</style>
