<script setup lang="ts">
import type { PinActionTag } from '@prisma/client'
import PinActionMenu from '~/components/reels/PinActionMenu.vue'
import ReelAskPinChip from '~/components/reels/ReelAskPinChip.vue'
import { formatTimestamp } from '~/lib/mediaUpload'

export type HudPin = {
  id: string
  timestampStart: number
  actionTag: PinActionTag
  kind: 'pending' | 'open'
}

const PROXIMITY_SECONDS = 0.4

const props = defineProps<{
  visible: boolean
  currentTime: number
  duration: number
  canPin: boolean
  pins: HudPin[]
}>()

const emit = defineEmits<{
  scrub: [seconds: number]
  pinSelect: [payload: { actionTag: PinActionTag; timestampStart: number }]
  pinMenuOpen: [open: boolean]
  scrubbingChange: [scrubbing: boolean]
}>()

const pinMenuOpen = ref(false)
const isScrubbing = ref(false)

const safeDuration = computed(() => Math.max(props.duration, 0.001))

const proximityPin = computed((): HudPin | null => {
  if (props.pins.length === 0) {
    return null
  }

  const nearby = props.pins.filter(
    (pin) => Math.abs(pin.timestampStart - props.currentTime) <= PROXIMITY_SECONDS,
  )

  if (nearby.length === 0) {
    return null
  }

  return nearby.reduce((best, pin) => {
    const bestDistance = Math.abs(best.timestampStart - props.currentTime)
    const pinDistance = Math.abs(pin.timestampStart - props.currentTime)

    if (pinDistance < bestDistance) {
      return pin
    }

    if (pinDistance === bestDistance && pin.kind === 'pending' && best.kind === 'open') {
      return pin
    }

    return best
  })
})

function tickLeft(timestampStart: number): string {
  const ratio = Math.max(0, Math.min(timestampStart / safeDuration.value, 1))

  return `${ratio * 100}%`
}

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

function onPinSelect(payload: { actionTag: PinActionTag; timestampStart: number }): void {
  emit('pinSelect', payload)
}

watch(pinMenuOpen, (open) => {
  emit('pinMenuOpen', open)
})
</script>

<template>
  <div
    class="pointer-events-none absolute inset-x-0 bottom-0 z-10 transition-opacity duration-300"
    :class="visible || pinMenuOpen || isScrubbing ? 'opacity-100' : 'opacity-0'"
  >
    <div
      class="pointer-events-none bg-linear-to-t from-black/80 via-black/40 to-transparent px-3 pb-3 pt-10"
    >
      <div
        v-if="proximityPin"
        class="pointer-events-none mb-2 flex justify-center"
      >
        <ReelAskPinChip :pin="proximityPin" compact />
      </div>

      <div class="pointer-events-auto flex items-center gap-2">
        <PinActionMenu
          v-model="pinMenuOpen"
          :timestamp-start="currentTime"
          :disabled="!canPin"
          location="top start"
          @select="onPinSelect"
        >
          <template #activator="{ props: menuActivatorProps }">
            <v-btn
              v-bind="menuActivatorProps"
              icon="lucide:map-pin"
              variant="text"
              rounded="lg"
              density="comfortable"
              size="small"
              class="shrink-0 text-white"
              aria-label="Pin at playhead"
            />
          </template>
        </PinActionMenu>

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

          <div
            class="pointer-events-none absolute inset-x-0 top-1/2 h-0 -translate-y-1/2"
            aria-hidden="true"
          >
            <span
              v-for="pin in pins"
              :key="pin.id"
              class="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
              :class="pin.kind === 'pending' ? 'bg-white' : 'bg-white/40'"
              :style="{ left: tickLeft(pin.timestampStart) }"
            />
          </div>
        </div>

        <span class="shrink-0 text-xs tabular-nums text-white/60">
          {{ formatTimestamp(duration) }}
        </span>
      </div>
    </div>
  </div>
</template>
