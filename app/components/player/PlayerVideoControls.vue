<script setup lang="ts">
import PlayerScrubber from "~/components/player/PlayerScrubber.vue";
import type { ScrubberDot } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";

/**
 * Controls inside the video frame. Always white over a soft scrim, in both themes.
 * Desktop: visible while paused; while playing they fade out until the pointer is over the frame.
 * Phone (10d): always shown, with 36px touch targets.
 */
const props = defineProps<{
  currentTime: number;
  duration: number;
  dots: ScrubberDot[];
  rate: number;
  muted: boolean;
  markers: boolean;
  playing: boolean;
  phone?: boolean;
}>();

const emit = defineEmits<{
  seek: [seconds: number];
  rate: [];
  mute: [];
  markers: [];
  fullscreen: [];
}>();

const shown = computed(() => (props.markers ? props.dots : []));
const phoneButton =
  "pointer-events-auto flex h-9 min-w-9 items-center justify-center rounded-[9px] px-1.5 text-[13px] font-semibold text-white outline-none active:bg-white/15";
const button =
  "pointer-events-auto flex size-8 items-center justify-center rounded-chrome text-white outline-none transition-colors hover:bg-white/15 focus-visible:bg-white/15";
</script>

<template>
  <div v-if="phone" class="pointer-events-none absolute inset-0">
    <span class="absolute inset-x-0 top-0 h-[72px] bg-linear-to-b from-black/45 to-transparent" />
    <span class="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-black/60 to-transparent" />
    <div class="absolute top-1.5 right-1.5 flex gap-0.5">
      <button type="button" :class="[phoneButton, 'tabular-nums']" aria-label="Playback speed" @click.stop="emit('rate')">{{ rate }}×</button>
      <button type="button" :class="phoneButton" :aria-label="muted ? 'Unmute' : 'Mute'" @click.stop="emit('mute')">
        <UIcon :name="muted ? 'i-lucide-volume-x' : 'i-lucide-volume-2'" class="size-[17px]" />
      </button>
      <button
        type="button"
        :class="phoneButton"
        :aria-label="markers ? 'Hide note markers' : 'Show note markers'"
        :aria-pressed="markers"
        @click.stop="emit('markers')"
      >
        <UIcon :name="markers ? 'i-lucide-message-square' : 'i-lucide-message-square-off'" class="size-[17px]" />
      </button>
    </div>
    <div class="absolute inset-x-0 bottom-0 flex flex-col pr-2 pb-1.5 pl-3">
      <div class="flex items-center gap-2">
        <span class="flex-1 text-[13px] text-white tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
          {{ formatTimestamp(currentTime) }}<span class="text-white/70"> / {{ formatTimestamp(duration) }}</span>
        </span>
        <button type="button" :class="phoneButton" aria-label="Full screen" @click.stop="emit('fullscreen')">
          <UIcon name="i-lucide-maximize" class="size-4" />
        </button>
      </div>
      <div class="pointer-events-auto mr-1">
        <PlayerScrubber overlay phone :current-time="currentTime" :duration="duration" :dots="shown" @seek="emit('seek', $event)" />
      </div>
    </div>
  </div>
  <div
    v-else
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
