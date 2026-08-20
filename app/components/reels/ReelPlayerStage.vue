<script setup lang="ts">
const props = defineProps<{
  mediaUrl: string | null;
  durationSeconds: number;
  status: string;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  timeUpdate: [seconds: number];
  playingChange: [playing: boolean];
  mutedChange: [muted: boolean];
  durationChange: [seconds: number];
}>();

const videoRef = ref<HTMLVideoElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);
const currentTime = ref(0);
const isPlaying = ref(false);
const isMuted = ref(false);
const resolvedDuration = ref(props.durationSeconds);

const isProcessing = computed(() => props.status === "processing");
const canPin = computed(() => props.status === "ready" && !props.disabled);

watch(
  () => props.durationSeconds,
  (value) => {
    if (value > 0) {
      resolvedDuration.value = value;
    }
  },
);

function onTimeUpdate(): void {
  if (!videoRef.value) {
    return;
  }

  currentTime.value = videoRef.value.currentTime;
  emit("timeUpdate", currentTime.value);
}

function onLoadedMetadata(): void {
  if (!videoRef.value) {
    return;
  }

  currentTime.value = videoRef.value.currentTime;
  emit("timeUpdate", currentTime.value);

  if (Number.isFinite(videoRef.value.duration) && videoRef.value.duration > 0) {
    resolvedDuration.value = videoRef.value.duration;
    emit("durationChange", videoRef.value.duration);
  }
}

function onPlayStateChange(): void {
  if (!videoRef.value) {
    return;
  }

  isPlaying.value = !videoRef.value.paused;
  emit("playingChange", isPlaying.value);
}

function togglePlay(): void {
  if (!videoRef.value) {
    return;
  }

  if (videoRef.value.paused) {
    void videoRef.value.play();
  } else {
    videoRef.value.pause();
  }
}

function stepBack(): void {
  seekTo(currentTime.value - 1 / 30);
}

function stepForward(): void {
  seekTo(currentTime.value + 1 / 30);
}

function toggleMute(): void {
  if (!videoRef.value) {
    return;
  }

  videoRef.value.muted = !videoRef.value.muted;
  isMuted.value = videoRef.value.muted;
  emit("mutedChange", isMuted.value);
}

function toggleFullscreen(): void {
  const target = stageRef.value;

  if (!target) {
    return;
  }

  if (document.fullscreenElement) {
    void document.exitFullscreen();

    return;
  }

  void target.requestFullscreen();
}

function seekTo(seconds: number): void {
  if (!videoRef.value) {
    return;
  }

  const clamped = Math.max(0, Math.min(seconds, resolvedDuration.value));
  videoRef.value.currentTime = clamped;
  currentTime.value = clamped;
  emit("timeUpdate", currentTime.value);
}

function onScrub(value: number): void {
  seekTo(value);
}

defineExpose({
  currentTime,
  isPlaying,
  isMuted,
  canPin,
  togglePlay,
  stepBack,
  stepForward,
  toggleMute,
  toggleFullscreen,
  seekTo,
});
</script>

<template>
  <div class="flex h-full min-h-0 justify-center">
    <div class="grid h-full min-h-0 grid-rows-[minmax(0,1fr)_auto]">
      <div
        ref="stageRef"
        class="reel-player-frame relative min-h-0 overflow-hidden rounded-2xl bg-shell-ink shadow-lg"
      >
        <video
          v-if="mediaUrl"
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
          class="absolute left-3 top-3 bg-black/60 text-white"
          :ripple="false"
        >
          Preview
        </v-chip>

        <div
          v-if="isProcessing"
          class="absolute inset-0 flex flex-col items-center justify-center bg-black/70"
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

      <!-- <div class="mt-3 flex w-full shrink-0 items-center gap-3">
        <span class="text-muted-foreground shrink-0 text-xs tabular-nums">
          {{ formatTimestamp(currentTime) }}
        </span>
        <v-slider
          :model-value="currentTime"
          :max="resolvedDuration"
          :step="0.1"
          hide-details
          color="primary"
          track-color="muted"
          class="grow"
          @update:model-value="onScrub"
        />
        <span class="text-muted-foreground shrink-0 text-xs tabular-nums">
          {{ formatTimestamp(resolvedDuration) }}
        </span>
      </div> -->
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
