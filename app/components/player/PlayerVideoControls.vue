<script setup lang="ts">
import PlayerScrubber from "~/components/player/PlayerScrubber.vue";
import type { ScrubberDot } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";

/**
 * Desktop controls inside the video frame. Always white over a soft scrim, in both themes.
 * Visible while paused; while playing they fade out until the pointer is over the frame.
 */
const props = defineProps<{
  currentTime: number;
  duration: number;
  dots: ScrubberDot[];
  rate: number;
  muted: boolean;
  markers: boolean;
  playing: boolean;
}>();

const emit = defineEmits<{
  seek: [seconds: number];
  rate: [];
  mute: [];
  markers: [];
  fullscreen: [];
}>();

const shown = computed(() => (props.markers ? props.dots : []));
const button =
  "pointer-events-auto flex size-8 items-center justify-center rounded-chrome text-white outline-none transition-colors hover:bg-white/15 focus-visible:bg-white/15";
</script>

<template>
  <div
    class="pointer-events-none absolute inset-0 hidden flex-col justify-between transition-opacity duration-300 lg:flex"
    :class="playing ? 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100' : 'opacity-100'"
  >
    <div class="flex justify-end gap-1 bg-linear-to-b from-black/35 to-transparent px-2.5 pt-2.5 pb-8">
      <button type="button" :class="[button, 'w-auto px-1.5 text-[13px] font-semibold tabular-nums']" aria-label="Playback speed" @click="emit('rate')">
        {{ rate }}×
      </button>
      <button type="button" :class="button" :aria-label="muted ? 'Unmute' : 'Mute'" @click="emit('mute')">
        <UIcon :name="muted ? 'i-lucide-volume-x' : 'i-lucide-volume-2'" class="size-[17px]" />
      </button>
      <button
        type="button"
        :class="button"
        :aria-label="markers ? 'Hide note markers' : 'Show note markers'"
        :aria-pressed="markers"
        @click="emit('markers')"
      >
        <UIcon :name="markers ? 'i-lucide-message-square' : 'i-lucide-message-square-off'" class="size-[17px]" />
      </button>
    </div>

    <div class="flex flex-col gap-1.5 bg-linear-to-t from-black/60 via-black/25 to-transparent px-3.5 pt-12 pb-2.5">
      <div class="flex items-center justify-between">
        <span class="text-[13px] text-white/70 tabular-nums">
          <span class="text-white">{{ formatTimestamp(currentTime) }}</span> / {{ formatTimestamp(duration) }}
        </span>
        <button type="button" :class="[button, '-mr-1.5']" aria-label="Full screen" @click="emit('fullscreen')">
          <UIcon name="i-lucide-scan" class="size-4" />
        </button>
      </div>
      <div class="pointer-events-auto">
        <PlayerScrubber overlay :current-time="currentTime" :duration="duration" :dots="shown" @seek="emit('seek', $event)" />
      </div>
    </div>
  </div>
</template>
