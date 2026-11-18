<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";

/**
 * The only place that touches the media element. Everything else reads currentTime / duration
 * from here, so the engine (native <video> today) can be swapped without touching the page.
 */
const props = defineProps<{
  src: string | null;
  poster?: string | null;
  label: string;
  /** Shown when there is no playable source yet. */
  emptyText?: string;
  /**
   * Phone shell: fill the box the shell sizes. The picture covers the box while the sheet is
   * collapsed and eases to letterboxed (contain) as it opens, using the shell's CSS variables.
   */
  fill?: boolean;
}>();

const emit = defineEmits<{
  timeupdate: [seconds: number];
  durationchange: [seconds: number];
  playing: [value: boolean];
}>();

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
  rate.value = next;

  if (video.value) {
    video.value.playbackRate = next;
  }
}

function toggleMute(): void {
  muted.value = !muted.value;

  if (video.value) {
    video.value.muted = muted.value;
  }
}

function fullscreen(): void {
  const el = video.value as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;

  if (!el) {
    return;
  }

  if (el.requestFullscreen) {
    void el.requestFullscreen().catch(() => undefined);
  } else {
    el.webkitEnterFullscreen?.();
  }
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
    class="group relative overflow-hidden"
    :class="fill ? 'size-full bg-black' : 'h-full max-w-full rounded-[10px] bg-[#141414] aspect-[9/16] lg:rounded-chrome-menu'"
    :style="fill ? { '--aspect': String(aspect) } : undefined"
  >
    <video
      v-if="src"
      ref="video"
      :key="src"
      :src="src"
      :poster="poster ?? undefined"
      playsinline
      preload="metadata"
      class="object-cover"
      :class="fill ? 'fill-media' : 'absolute inset-0 size-full'"
      @click="toggle"
      @timeupdate="syncTime"
      @seeked="syncTime"
      @loadedmetadata="syncDuration"
      @durationchange="syncDuration"
      @play="setPlaying(true)"
      @pause="setPlaying(false)"
      @ended="setPlaying(false)"
    />
    <template v-else>
      <img v-if="poster" :src="poster" alt="" class="object-cover opacity-60" :class="fill ? 'fill-media' : 'absolute inset-0 size-full'" />
      <p class="absolute inset-0 flex items-center justify-center px-6 text-center text-[13px] text-[#a3a3a3]">
        {{ emptyText ?? "Preparing preview" }}
      </p>
    </template>
    <span v-if="!fill" class="absolute top-2 left-2 flex h-[22px] items-center rounded-[6px] bg-[#0a0a0a]/70 px-2 text-[11px] font-bold backdrop-blur-md lg:hidden">
      {{ label }}
    </span>
    <button
      v-if="src && !isPlaying"
      type="button"
      :aria-label="`Play ${label}`"
      class="absolute top-1/2 left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center outline-none"
      :class="fill ? 'fill-play' : 'size-11 lg:size-16'"
      @click="play"
    >
      <!-- Same mark as the home and project cards: bare icon, fills blue and settles on hover. -->
      <IconifyIcon
        name="andrsrxn:play"
        class="pointer-events-none origin-center scale-100 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-[scale] duration-500 ease-[cubic-bezier(0.34,1.45,0.64,1)] group-hover:scale-[0.84] group-hover:[--play-fill:#0011ff] group-hover:[--play-fill-opacity:1] group-focus-visible:scale-[0.84] group-focus-visible:[--play-fill:#0011ff] group-focus-visible:[--play-fill-opacity:1] group-has-[:focus-visible]:scale-[0.84] group-has-[:focus-visible]:[--play-fill:#0011ff] group-has-[:focus-visible]:[--play-fill-opacity:1]"
        :class="fill ? 'size-full' : 'size-8 lg:size-12'"
      />
    </button>
    <!-- Desktop controls drawn inside the frame (speed, sound, markers, time, scrubber). -->
    <slot v-if="src" name="overlay" :playing="isPlaying" />
  </div>
</template>

<style>
/*
 * Phone fill: full height of the box; width runs from the box's width (cover, sheet collapsed)
 * down to the picture's own width at that height (contain, sheet open). --q and --b come from
 * PlayerPhoneShell; the box is var(--vid-h) tall.
 */
.fill-play {
  width: calc(52px - 16px * var(--q, 0));
  height: calc(52px - 16px * var(--q, 0));
}

.fill-media {
  position: absolute;
  top: 0;
  left: 50%;
  height: 100%;
  max-width: none;
  width: max(calc(100% * (1 - var(--q, 0))), calc(var(--vid-h, 0px) * var(--aspect)));
  translate: -50% 0;
}
</style>
