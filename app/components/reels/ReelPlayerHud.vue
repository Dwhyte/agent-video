<script setup lang="ts">
import { formatTimestamp } from '~/lib/mediaUpload'

const props = defineProps<{
  visible: boolean
  currentTime: number
  duration: number
}>()

const emit = defineEmits<{
  scrub: [seconds: number]
  scrubbingChange: [scrubbing: boolean]
}>()

const isScrubbing = ref(false)

const safeDuration = computed(() => Math.max(props.duration, 0.001))

function onScrub(value: number): void {
  emit('scrub', value)
}

function onScrubStart(): void {
  isScrubbing.value = true
  emit('scrubbingChange', true)
}

function onScrubEnd(): void {
  isScrubbing.value = false
  emit('scrubbingChange', false)
}
</script>

<template>
  <div
    class="pointer-events-none absolute inset-x-0 bottom-0 z-10 transition-opacity duration-300"
    :class="visible || isScrubbing ? 'opacity-100' : 'opacity-0'"
  >
    <div
      class="pointer-events-none bg-linear-to-t from-black/80 via-black/40 to-transparent px-3 pb-3 pt-10"
    >
      <div class="pointer-events-auto flex items-center gap-2">
        <span class="shrink-0 text-xs tabular-nums text-white/80">
          {{ formatTimestamp(currentTime) }}
        </span>

        <div class="relative min-w-0 grow">
          <v-slider
            :model-value="currentTime"
            :max="safeDuration"
            :step="0.1"
            hide-details
            color="white"
            track-color="rgba(255,255,255,0.25)"
            thumb-color="white"
            class="reel-player-hud-slider"
            @update:model-value="onScrub"
            @start="onScrubStart"
            @end="onScrubEnd"
          />
        </div>

        <span class="shrink-0 text-xs tabular-nums text-white/60">
          {{ formatTimestamp(duration) }}
        </span>
      </div>
    </div>
  </div>
</template>
