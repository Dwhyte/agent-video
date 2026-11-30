<script setup lang="ts">
import { FILMSTRIP_FRAME_COUNT, filmstripTime } from "#shared/filmstrip";
import type { ScrubberDot } from "~/features/review/player";

const props = defineProps<{
  src: string | null;
  mediaUrl: string;
  duration: number;
  current: number;
  dots: ScrubberDot[];
}>();

const emit = defineEmits<{ seek: [seconds: number] }>();
const strip = ref<HTMLElement | null>(null);
const spriteFailed = ref(false);
const useVideoFrames = computed(() => !props.src || spriteFailed.value);
let frameIndex = 0;

watch(() => props.src, () => { spriteFailed.value = false; });

const frames = computed(() => Array.from({ length: FILMSTRIP_FRAME_COUNT }, (_, index) => filmstripTime(index, props.duration)));

function frameAt(seconds: number): number {
  return Math.min(FILMSTRIP_FRAME_COUNT - 1, Math.max(0, Math.floor(seconds / props.duration * FILMSTRIP_FRAME_COUNT)));
}

const activeFrame = computed(() => frameAt(props.current));
const notedFrames = computed(() => new Set(props.dots.map((dot) => frameAt(dot.timeSeconds))));

function timeLabel(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function frameStyle(index: number): Record<string, string> | undefined {
  if (useVideoFrames.value) return;

  return {
    backgroundImage: `url("${props.src}")`,
    backgroundSize: `${FILMSTRIP_FRAME_COUNT * 100}% 100%`,
    backgroundPosition: `${index * 100 / (FILMSTRIP_FRAME_COUNT - 1)}% center`,
  };
}

function startSampling(event: Event): void {
  frameIndex = 0;
  captureFrame(event);
}

// Sample old takes from a separate video element so playback and the review timestamp are untouched.
function captureFrame(event: Event): void {
  const media = event.currentTarget as HTMLVideoElement;
  const canvas = strip.value?.querySelectorAll("canvas")[frameIndex];
  const context = canvas?.getContext("2d");
  if (!canvas || !context || !media.videoWidth || !media.videoHeight) return;

  const scale = Math.min(canvas.width / media.videoWidth, canvas.height / media.videoHeight);
  const width = media.videoWidth * scale;
  const height = media.videoHeight * scale;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(media, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

  frameIndex += 1;
  if (frameIndex < frames.value.length) {
    media.currentTime = frames.value[frameIndex]!;
  } else {
    media.removeAttribute("src");
    media.load();
  }
}
</script>

<template>
  <section ref="strip" aria-label="Video thumbnails" class="shrink-0 border-t border-hairline bg-panel px-5 py-3">
    <video
      v-if="useVideoFrames"
      :key="mediaUrl"
      :src="mediaUrl"
      preload="auto"
      muted
      playsinline
      aria-hidden="true"
      class="pointer-events-none absolute size-px opacity-0"
      @loadeddata="startSampling"
      @seeked="captureFrame"
    />
    <img v-else-if="src" :src="src" alt="" class="hidden" @error="spriteFailed = true" />

    <div class="grid w-full gap-2 px-1 py-1" :style="{ gridTemplateColumns: `repeat(${FILMSTRIP_FRAME_COUNT}, minmax(0, 1fr))` }">
      <button
        v-for="(seconds, index) in frames"
        :key="index"
        type="button"
        class="relative aspect-[9/16] max-h-[min(24vh,14rem)] w-full overflow-hidden rounded-chrome border border-hairline bg-well"
        :class="index === activeFrame ? 'ring-2 ring-primary' : 'hover:ring-1 hover:ring-primary'"
        :aria-current="index === activeFrame ? 'true' : undefined"
        :aria-label="`Jump to ${timeLabel(seconds)}${notedFrames.has(index) ? ', has notes' : ''}`"
        @click="emit('seek', seconds)"
      >
        <canvas v-if="useVideoFrames" width="72" height="128" aria-hidden="true" class="absolute inset-0 size-full object-cover" />
        <span v-else aria-hidden="true" class="absolute inset-x-0 top-1/2 aspect-[9/16] -translate-y-1/2 bg-no-repeat" :style="frameStyle(index)" />
        <span class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/65 py-0.5 text-[10px] tabular-nums text-white">
          <span v-if="notedFrames.has(index)" aria-hidden="true" class="size-1.5 rounded-full bg-primary" />
          {{ timeLabel(seconds) }}
        </span>
      </button>
    </div>
  </section>
</template>
