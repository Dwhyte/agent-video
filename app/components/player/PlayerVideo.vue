<script setup lang="ts">
import "@videojs/html/video/player";
import "@videojs/html/video/skin";
import FadeArc from "~/components/FadeArc.vue";

/**
 * The review player: Video.js 10 (`<video-player>` + its packaged `<video-skin>`) around a
 * native `<video>`. The skin draws every control (play, scrubber, time, volume, speed,
 * captions, full screen, keyboard shortcuts). This component stays the only place that touches
 * the media: the page reads currentTime / duration from its events and drives it through the
 * exposed methods.
 *
 * HLS later: swap the `<video>` for `<hlsjs-video>` (or `<lazy-video>`, which picks the engine
 * from the URL) from `@videojs/html/media/*`. Nothing outside this file changes.
 */
const props = defineProps<{
  src: string | null;
  poster?: string | null;
  label: string;
  preparing?: boolean;
  /** Shown when there is no playable source yet. */
  emptyText?: string;
  /**
   * Phone shell: fill the box the shell sizes. The picture covers the box while the sheet is
   * collapsed and eases to letterboxed (contain) as it opens, using the shell's CSS variables.
   */
  fill?: boolean;
  /** Corner chips over the picture, e.g. "Original" and "Preview · uploading 40%". */
  tags?: { start?: string | null; end?: string | null };
}>();

const emit = defineEmits<{
  timeupdate: [seconds: number];
  durationchange: [seconds: number];
  playing: [value: boolean];
}>();

type PlayerStore = { requestFullscreen?: () => Promise<void> };
type PlayerElement = HTMLElement & { store?: PlayerStore };

const player = ref<PlayerElement | null>(null);
const video = ref<HTMLVideoElement | null>(null);
const currentTime = ref(0);
const duration = ref(0);
const isPlaying = ref(false);
const rate = ref(1);
const muted = ref(false);
/** Width / height of the picture, for the phone fill mode. Reels default to 9:16. */
const aspect = ref(9 / 16);

function syncTime(): void {
  const el = video.value;

  if (!el) {
    return;
  }

  currentTime.value = el.currentTime;
  emit("timeupdate", el.currentTime);
}

function syncDuration(): void {
  const el = video.value;
  const value = el && Number.isFinite(el.duration) ? el.duration : 0;
  duration.value = value;

  if (el?.videoWidth && el.videoHeight) {
    aspect.value = el.videoWidth / el.videoHeight;
  }

  emit("durationchange", value);
}

// The skin changes speed and mute itself; keep our copies in step with the media.
function syncRate(): void {
  rate.value = video.value?.playbackRate ?? 1;
}

function syncMuted(): void {
  muted.value = video.value?.muted ?? false;
}

function setPlaying(value: boolean): void {
  isPlaying.value = value;
  emit("playing", value);
}

async function play(): Promise<void> {
  try {
    await video.value?.play();
  } catch {
    // Autoplay policy or a source that failed to load: stay paused.
  }
}

function pause(): void {
  video.value?.pause();
}

function toggle(): void {
  if (isPlaying.value) {
    pause();
  } else {
    void play();
  }
}

function seek(seconds: number): void {
  const el = video.value;

  if (!el) {
    return;
  }

  const end = Number.isFinite(el.duration) ? el.duration : seconds;
  el.currentTime = Math.min(Math.max(0, seconds), end);
  syncTime();
}

function cycleRate(): void {
  const rates = [1, 1.5, 2, 0.5];
  const next = rates[(rates.indexOf(rate.value) + 1) % rates.length] ?? 1;

  if (video.value) {
    video.value.playbackRate = next;
  }
}

function toggleMute(): void {
  if (video.value) {
    video.value.muted = !video.value.muted;
  }
}

function fullscreen(): void {
  void player.value?.store?.requestFullscreen?.().catch(() => undefined);
}

watch(
  () => props.src,
  () => {
    currentTime.value = 0;
    duration.value = 0;
    setPlaying(false);
  },
);

defineExpose({ currentTime, duration, isPlaying, rate, muted, play, pause, toggle, seek, cycleRate, toggleMute, fullscreen });
</script>

<template>
  <div
    class="relative overflow-hidden"
    :class="fill ? 'player-fill size-full bg-black' : 'h-full max-w-full rounded-[10px] bg-[#141414] aspect-[9/16] lg:rounded-chrome-menu'"
    :style="fill ? { '--aspect': String(aspect) } : undefined"
  >
    <video-player v-if="src" ref="player" :key="src" :poster="poster ?? undefined" class="block size-full">
      <video-skin class="block size-full">
        <video
          ref="video"
          :src="src"
          playsinline
          preload="metadata"
          :class="fill ? 'fill-media' : ''"
          @timeupdate="syncTime"
          @seeked="syncTime"
          @loadedmetadata="syncDuration"
          @durationchange="syncDuration"
          @ratechange="syncRate"
          @volumechange="syncMuted"
          @play="setPlaying(true)"
          @pause="setPlaying(false)"
          @ended="setPlaying(false)"
        />
      </video-skin>
    </video-player>
    <template v-else>
      <img v-if="poster" :src="poster" alt="" class="absolute inset-0 size-full object-cover" :class="preparing ? 'opacity-30' : 'opacity-60'" />
      <div v-if="preparing" role="status" class="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
        <FadeArc class="size-12" />
        <span class="text-sm font-medium">{{ emptyText ?? "Generating preview…" }}</span>
      </div>
      <p v-else class="absolute inset-0 flex items-center justify-center px-6 text-center text-[13px] text-[#a3a3a3]">
        {{ emptyText ?? "Preparing preview" }}
      </p>
    </template>
    <div
      v-if="tags?.start || tags?.end"
      class="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2"
      :class="fill ? 'top-[calc(env(safe-area-inset-top)+64px)]' : ''"
    >
      <span v-if="tags.start" class="rounded-chrome-xs bg-black/60 px-2 text-xs leading-[22px] font-medium text-white backdrop-blur-[10px]">{{ tags.start }}</span>
      <span v-else />
      <span v-if="tags.end" class="rounded-chrome-xs bg-black/60 px-2 text-xs leading-[22px] font-medium text-white/85 tabular-nums backdrop-blur-[10px]">{{ tags.end }}</span>
    </div>
  </div>
</template>

<style>
/* The phone shell clips the player to its own rounded frame. */
.player-fill video-skin {
  --media-border-radius: 0;
  --media-border-color: transparent;
  --media-object-fit: var(--rv-fit, cover);
}

/*
 * Phone fill: full height of the box; width runs from the box's width (cover, sheet collapsed)
 * down to the picture's own width at that height (contain, sheet open). --q comes from
 * PlayerPhoneShell; the box is var(--vid-h) tall. Light-DOM styles beat the skin's ::slotted.
 */
video-skin video.fill-media {
  position: absolute;
  top: 0;
  left: 50%;
  height: 100%;
  max-width: none;
  object-fit: cover;
  width: max(calc(100% * (1 - var(--q, 0))), calc(var(--vid-h, 0px) * var(--aspect)));
  translate: -50% 0;
}
</style>
