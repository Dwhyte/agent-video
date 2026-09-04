<script setup lang="ts">
import AgentSelectionOverlay from '~/components/reels/AgentSelectionOverlay.vue'
import ReelPlayerHud from '~/components/reels/ReelPlayerHud.vue'
import { isImageMedia } from '~/lib/mediaKind'
import { posterSeekSeconds } from '~/lib/reelPlayerPoster'
import type { RemotionInputProps } from '~/remotion/types'
import { useAgentStageStore } from '~/stores/agentStage'

const PlayerViewWrapper = defineAsyncComponent(
  () => import('~/remotion/PlayerViewWrapper.vue'),
)

const HUD_HIDE_DELAY_MS = 1200

const props = defineProps<{
  mediaUrl: string | null
  posterUrl?: string | null
  posterVideoUrl?: string | null
  mediaMimeType?: string | null
  durationSeconds: number
  status: string
  disabled?: boolean
  remotionInputProps?: RemotionInputProps | null
  captionDragEnabled?: boolean
}>()

const emit = defineEmits<{
  timeUpdate: [seconds: number]
  playingChange: [playing: boolean]
  mutedChange: [muted: boolean]
  durationChange: [seconds: number]
  captionDragEnd: [
    payload: { id: string; x: number; y: number; versionId?: string },
  ]
}>()

const agentStage = useAgentStageStore()
const { captionDraft } = storeToRefs(agentStage)

const videoRef = ref<HTMLVideoElement | null>(null)
const remotionRef = ref<InstanceType<typeof PlayerViewWrapper> | null>(null)
const stageRef = ref<HTMLElement | null>(null)
const currentTime = ref(0)
const isPlaying = ref(false)
const isMuted = ref(false)
const resolvedDuration = ref(props.durationSeconds)
const isPointerOver = ref(false)
const isScrubbing = ref(false)
const coverDismissed = ref(false)
const coverVideoRef = ref<HTMLVideoElement | null>(null)

let hideHudTimer: ReturnType<typeof setTimeout> | null = null

const usesRemotion = computed(
  () => props.remotionInputProps !== null && props.remotionInputProps !== undefined,
)
const isProcessing = computed(() => props.status === 'processing')
const isStill = computed(
  () => !usesRemotion.value && isImageMedia(props.mediaMimeType, props.mediaUrl),
)
const hasStage = computed(() => usesRemotion.value || Boolean(props.mediaUrl))
const showStageCover = computed(
  () =>
    !coverDismissed.value &&
    !isPlaying.value &&
    currentTime.value < 0.05 &&
    Boolean(props.posterUrl || props.posterVideoUrl),
)

const isHudVisible = computed(() => {
  if (isProcessing.value || !hasStage.value || isStill.value) {
    return false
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

watch(
  () => props.remotionInputProps?.duration,
  (value) => {
    if (value !== undefined && value > 0) {
      resolvedDuration.value = value
    }
  },
)

watch(isPlaying, (playing) => {
  if (playing) {
    coverDismissed.value = true
  }
})

watch(currentTime, (seconds) => {
  if (seconds > 0.05) {
    coverDismissed.value = true
  }
})

watch(
  () =>
    props.mediaUrl ??
    props.remotionInputProps?.tracks.picture[0]?.src ??
    null,
  () => {
    coverDismissed.value = false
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

  if (!isPlaying.value || isScrubbing.value) {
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
  if (!isPlaying.value) {
    return
  }

  scheduleHideHud()
}

function onTimeUpdate(seconds: number): void {
  currentTime.value = seconds
  emit('timeUpdate', seconds)
}

function onDurationChange(seconds: number): void {
  if (seconds > 0) {
    resolvedDuration.value = seconds
  }

  emit('durationChange', seconds)
}

function onPlayingChange(playing: boolean): void {
  isPlaying.value = playing
  emit('playingChange', playing)

  if (playing) {
    if (!isPointerOver.value) {
      scheduleHideHud()
    }
  } else {
    clearHideHudTimer()
  }
}

function onMutedChange(muted: boolean): void {
  isMuted.value = muted
  emit('mutedChange', muted)
}

function onVideoTimeUpdate(): void {
  if (!videoRef.value) {
    return
  }

  onTimeUpdate(videoRef.value.currentTime)
}

function onLoadedMetadata(): void {
  if (!videoRef.value) {
    return
  }

  onTimeUpdate(videoRef.value.currentTime)

  if (Number.isFinite(videoRef.value.duration) && videoRef.value.duration > 0) {
    onDurationChange(videoRef.value.duration)
  }
}

function onVideoPlayStateChange(): void {
  if (!videoRef.value) {
    return
  }

  onPlayingChange(!videoRef.value.paused)
}

function pause(): void {
  if (usesRemotion.value) {
    remotionRef.value?.pause()

    return
  }

  if (!videoRef.value || videoRef.value.paused) {
    return
  }

  videoRef.value.pause()
}

function togglePlay(): void {
  if (usesRemotion.value) {
    remotionRef.value?.togglePlay()

    return
  }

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
  if (usesRemotion.value) {
    remotionRef.value?.toggleMute()

    return
  }

  if (!videoRef.value) {
    return
  }

  videoRef.value.muted = !videoRef.value.muted
  onMutedChange(videoRef.value.muted)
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
  const clamped = Math.max(0, Math.min(seconds, resolvedDuration.value))

  if (usesRemotion.value) {
    remotionRef.value?.seekTo(clamped)

    return
  }

  if (!videoRef.value) {
    return
  }

  videoRef.value.currentTime = clamped
  onTimeUpdate(clamped)
}

function onCaptionPositionUpdate(x: number, y: number): void {
  agentStage.updateCaptionDraftPosition(x, y)
}

function onCaptionDragEnd(payload: { x: number; y: number }): void {
  const draft = captionDraft.value

  if (!draft) {
    return
  }

  emit('captionDragEnd', {
    id: draft.id,
    x: payload.x,
    y: payload.y,
    versionId: draft.versionId,
  })
}

function onScrub(value: number): void {
  seekTo(value)
}

function onCoverVideoReady(): void {
  const video = coverVideoRef.value

  if (!video) {
    return
  }

  video.currentTime = posterSeekSeconds(video.duration)
}

onBeforeUnmount(() => {
  clearHideHudTimer()
})

defineExpose({
  currentTime,
  isPlaying,
  isMuted,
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
    <div
      ref="stageRef"
      class="reel-player-frame relative min-h-0 overflow-hidden rounded-2xl bg-shell-ink shadow-lg"
      @pointerenter="onPointerEnter"
      @pointerleave="onPointerLeave"
    >
      <PlayerViewWrapper
        v-if="usesRemotion && remotionInputProps"
        ref="remotionRef"
        :input-props="remotionInputProps"
        :poster-url="posterUrl"
        :poster-video-url="posterVideoUrl"
        class="size-full"
        @frame-update="onTimeUpdate"
        @playing-change="onPlayingChange"
        @muted-change="onMutedChange"
        @duration-change="onDurationChange"
      />
      <img
        v-else-if="mediaUrl && isStill"
        :src="mediaUrl"
        alt=""
        class="size-full object-cover"
      />
      <video
        v-else-if="mediaUrl"
        ref="videoRef"
        :src="mediaUrl"
        :poster="posterUrl ?? undefined"
        class="size-full object-cover"
        playsinline
        @timeupdate="onVideoTimeUpdate"
        @loadedmetadata="onLoadedMetadata"
        @play="onVideoPlayStateChange"
        @pause="onVideoPlayStateChange"
      />
      <div
        v-else
        class="flex size-full items-center justify-center bg-shell-ink"
      >
        <v-icon icon="lucide:clapperboard" size="40" class="text-white/40" />
      </div>
      <img
        v-if="showStageCover && posterUrl"
        :src="posterUrl"
        alt=""
        class="pointer-events-none absolute inset-0 z-10 size-full object-cover"
      />
      <video
        v-else-if="showStageCover && posterVideoUrl"
        ref="coverVideoRef"
        :src="posterVideoUrl"
        class="pointer-events-none absolute inset-0 z-10 size-full object-cover"
        muted
        playsinline
        preload="auto"
        @loadedmetadata="onCoverVideoReady"
      />

      <v-chip
        v-if="hasStage"
        size="x-small"
        variant="flat"
        class="absolute left-3 top-3 z-20 bg-black/60 text-white"
        :ripple="false"
      >
        Preview
      </v-chip>

      <AgentSelectionOverlay
        v-if="captionDraft && !captionDraft.committed"
        :x="captionDraft.x"
        :y="captionDraft.y"
        :text="captionDraft.text"
        :committed="captionDraft.committed"
        :draggable="captionDragEnabled !== false"
        @update:x="(value) => onCaptionPositionUpdate(value, captionDraft?.y ?? 84)"
        @update:y="(value) => onCaptionPositionUpdate(captionDraft?.x ?? 50, value)"
        @drag-end="onCaptionDragEnd"
      />

      <ReelPlayerHud
        v-if="hasStage && !isProcessing && !isStill"
        :visible="isHudVisible"
        :current-time="currentTime"
        :duration="resolvedDuration"
        @scrub="onScrub"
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
</template>

<style scoped>
.reel-player-frame {
  height: 900px;
  max-height: 100%;
  width: auto;
  aspect-ratio: 9 / 16;
}
</style>
