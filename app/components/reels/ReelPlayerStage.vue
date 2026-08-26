<script setup lang="ts">
import type { PinActionTag } from '@prisma/client'
import ReelPlayerHud, { type HudPin } from '~/components/reels/ReelPlayerHud.vue'
import { isImageMedia } from '~/lib/mediaKind'

const HUD_HIDE_DELAY_MS = 1200

const props = defineProps<{
  mediaUrl: string | null
  mediaMimeType?: string | null
  durationSeconds: number
  status: string
  disabled?: boolean
  pins?: HudPin[]
}>()

const emit = defineEmits<{
  timeUpdate: [seconds: number]
  playingChange: [playing: boolean]
  mutedChange: [muted: boolean]
  durationChange: [seconds: number]
  pinSelect: [payload: { actionTag: PinActionTag; timestampStart: number }]
}>()

const videoRef = ref<HTMLVideoElement | null>(null)
const stageRef = ref<HTMLElement | null>(null)
const currentTime = ref(0)
const isPlaying = ref(false)
const isMuted = ref(false)
const resolvedDuration = ref(props.durationSeconds)
const isPointerOver = ref(false)
const isPinMenuOpen = ref(false)
const isScrubbing = ref(false)
const wasPlayingBeforePinMenu = ref(false)

let hideHudTimer: ReturnType<typeof setTimeout> | null = null

const isProcessing = computed(() => props.status === 'processing')
const isStill = computed(() =>
  isImageMedia(props.mediaMimeType, props.mediaUrl),
)
const canPin = computed(
  () => props.status === 'ready' && !props.disabled && !isStill.value,
)
const hudPins = computed(() => props.pins ?? [])

const isHudVisible = computed(() => {
  if (isProcessing.value || !props.mediaUrl || isStill.value) {
    return false
  }

  if (isPinMenuOpen.value) {
    return true
  }

  if (isScrubbing.value) {
    return true
  }

  if (!isPlaying.value) {
    return true
  }

  return isPointerOver.value
})

watch(
  () => props.durationSeconds,
  (value) => {
    if (value > 0) {
      resolvedDuration.value = value
    }
  },
)

function clearHideHudTimer(): void {
  if (hideHudTimer !== null) {
    clearTimeout(hideHudTimer)
    hideHudTimer = null
  }
}

function scheduleHideHud(): void {
  clearHideHudTimer()

  if (!isPlaying.value || isPinMenuOpen.value) {
    return
  }

  hideHudTimer = setTimeout(() => {
    isPointerOver.value = false
    hideHudTimer = null
  }, HUD_HIDE_DELAY_MS)
}

function onPointerEnter(): void {
  clearHideHudTimer()
  isPointerOver.value = true
}

function onPointerLeave(): void {
  if (!isPlaying.value || isPinMenuOpen.value) {
    return
  }

  scheduleHideHud()
}

function onPinMenuOpen(open: boolean): void {
  isPinMenuOpen.value = open

  if (open) {
    clearHideHudTimer()
    wasPlayingBeforePinMenu.value = isPlaying.value

    if (videoRef.value && !videoRef.value.paused) {
      videoRef.value.pause()
    }

    return
  }

  if (wasPlayingBeforePinMenu.value && videoRef.value) {
    void videoRef.value.play()
  }

  wasPlayingBeforePinMenu.value = false

  if (isPlaying.value) {
    isPointerOver.value = true
  } else if (!isPointerOver.value) {
    scheduleHideHud()
  }
}

function onTimeUpdate(): void {
  if (!videoRef.value) {
    return
  }

  currentTime.value = videoRef.value.currentTime
  emit('timeUpdate', currentTime.value)
}

function onLoadedMetadata(): void {
  if (!videoRef.value) {
    return
  }

  currentTime.value = videoRef.value.currentTime
  emit('timeUpdate', currentTime.value)

  if (Number.isFinite(videoRef.value.duration) && videoRef.value.duration > 0) {
    resolvedDuration.value = videoRef.value.duration
    emit('durationChange', videoRef.value.duration)
  }
}

function onPlayStateChange(): void {
  if (!videoRef.value) {
    return
  }

  isPlaying.value = !videoRef.value.paused
  emit('playingChange', isPlaying.value)

  if (isPlaying.value) {
    if (!isPointerOver.value && !isPinMenuOpen.value) {
      scheduleHideHud()
    }
  } else {
    clearHideHudTimer()
  }
}

function pause(): void {
  if (!videoRef.value || videoRef.value.paused) {
    return
  }

  videoRef.value.pause()
}

function togglePlay(): void {
  if (!videoRef.value) {
    return
  }

  if (videoRef.value.paused) {
    void videoRef.value.play()
  } else {
    videoRef.value.pause()
  }
}

function stepBack(): void {
  seekTo(currentTime.value - 1 / 30)
}

function stepForward(): void {
  seekTo(currentTime.value + 1 / 30)
}

function toggleMute(): void {
  if (!videoRef.value) {
    return
  }

  videoRef.value.muted = !videoRef.value.muted
  isMuted.value = videoRef.value.muted
  emit('mutedChange', isMuted.value)
}

function toggleFullscreen(): void {
  const target = stageRef.value

  if (!target) {
    return
  }

  if (document.fullscreenElement) {
    void document.exitFullscreen()

    return
  }

  void target.requestFullscreen()
}

function seekTo(seconds: number): void {
  if (!videoRef.value) {
    return
  }

  const clamped = Math.max(0, Math.min(seconds, resolvedDuration.value))
  videoRef.value.currentTime = clamped
  currentTime.value = clamped
  emit('timeUpdate', currentTime.value)
}

function onScrub(value: number): void {
  seekTo(value)
}

function onPinSelect(payload: { actionTag: PinActionTag; timestampStart: number }): void {
  emit('pinSelect', payload)
}

onBeforeUnmount(() => {
  clearHideHudTimer()
})

defineExpose({
  currentTime,
  isPlaying,
  isMuted,
  canPin,
  pause,
  togglePlay,
  stepBack,
  stepForward,
  toggleMute,
  toggleFullscreen,
  seekTo,
})
</script>

<template>
  <div class="flex h-full min-h-0 justify-center">
    <div class="grid h-full min-h-0 grid-rows-[minmax(0,1fr)_auto]">
      <div
        ref="stageRef"
        class="reel-player-frame relative min-h-0 overflow-hidden rounded-2xl bg-shell-ink shadow-lg"
        @pointerenter="onPointerEnter"
        @pointerleave="onPointerLeave"
      >
        <img
          v-if="mediaUrl && isStill"
          :src="mediaUrl"
          alt=""
          class="size-full object-cover"
        />
        <video
          v-else-if="mediaUrl"
          ref="videoRef"
          :src="mediaUrl"
          class="size-full object-cover"
          playsinline
          @timeupdate="onTimeUpdate"
          @loadedmetadata="onLoadedMetadata"
          @play="onPlayStateChange"
          @pause="onPlayStateChange"
        />
        <div
          v-else
          class="flex size-full items-center justify-center bg-shell-ink"
        >
          <v-icon icon="lucide:clapperboard" size="40" class="text-white/40" />
        </div>

        <v-chip
          v-if="mediaUrl"
          size="x-small"
          variant="flat"
          class="absolute left-3 top-3 z-20 bg-black/60 text-white"
          :ripple="false"
        >
          Preview
        </v-chip>

        <ReelPlayerHud
          v-if="mediaUrl && !isProcessing && !isStill"
          :visible="isHudVisible"
          :current-time="currentTime"
          :duration="resolvedDuration"
          :can-pin="canPin"
          :pins="hudPins"
          @scrub="onScrub"
          @pin-select="onPinSelect"
          @pin-menu-open="onPinMenuOpen"
          @scrubbing-change="isScrubbing = $event"
        />

        <div
          v-if="isProcessing"
          class="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70"
        >
          <v-progress-circular
            indeterminate
            color="white"
            size="32"
            width="2"
          />
          <p class="mt-3 text-sm font-medium text-white">Running signature</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reel-player-frame {
  height: 100%;
  width: auto;
  aspect-ratio: 9 / 16;
}
</style>
