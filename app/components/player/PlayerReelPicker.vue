<script setup lang="ts">
import { formatTimestamp } from "~/lib/mediaPreview";

/** One video in the folder, as the picker shows it. */
export type ReelChoice = {
  id: string;
  name: string;
  posterUrl: string | null;
  durationSeconds: number | null;
  /** Null when its shape isn't known yet. */
  vertical: boolean | null;
  guess: boolean;
  /** The reel right now, when changing it. */
  current: boolean;
  /** "Best guess", "Looks like a style ref", "Landscape"… */
  note: string;
};

/**
 * "Which one is the reel?": where the video goes when a folder brought several. Each card is the
 * video's poster at 9:16 (landscape ones letterboxed), its length, name and a one-line note.
 * The best guess is ringed and badged; clicking any card makes it the reel.
 */
defineProps<{
  choices: ReelChoice[];
  /** The card being saved. */
  picking: string | null;
  /** Changing an earlier pick: offer a way back. */
  changing?: boolean;
  /** Phone: smaller cards that scroll sideways. */
  compact?: boolean;
}>();

const emit = defineEmits<{ pick: [takeId: string]; cancel: [] }>();
</script>

<template>
  <div class="picker-rise flex max-h-full w-full flex-col items-center gap-6 overflow-y-auto px-6 py-4" :class="compact ? 'gap-4 px-0' : ''">
    <div class="text-center" :class="compact ? 'px-4' : ''">
      <h2 class="font-semibold tracking-[-0.01em]" :class="compact ? 'text-lg text-white' : 'text-[22px] text-fg'">Which one is the reel?</h2>
      <p class="mt-1.5" :class="compact ? 'text-[13px] text-white/60' : 'text-sm text-fg-3'">The other videos become B-roll.</p>
    </div>

    <div
      class="flex items-start"
      :class="compact ? 'w-full snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]' : 'flex-wrap justify-center gap-[22px]'"
      role="radiogroup"
      aria-label="Which video is the reel"
    >
      <button
        v-for="choice in choices"
        :key="choice.id"
        type="button"
        role="radio"
        :aria-checked="choice.current"
        class="pick-card group shrink-0 snap-start text-left outline-none disabled:cursor-wait"
        :class="compact ? 'w-[132px]' : 'w-[200px]'"
        :disabled="picking !== null"
        @click="emit('pick', choice.id)"
      >
        <span
          class="pick-cover relative block aspect-[9/16] overflow-hidden rounded-composer bg-well"
          :class="choice.guess || choice.current ? 'is-ringed' : ''"
        >
          <img
            v-if="choice.posterUrl"
            :src="choice.posterUrl"
            alt=""
            class="absolute inset-0 size-full"
            :class="choice.vertical === false ? 'object-contain' : 'object-cover'"
            draggable="false"
          />
          <span v-else class="absolute inset-0 flex items-center justify-center text-fg-4">
            <UIcon name="i-lucide-film" class="size-6" />
          </span>
          <span
            v-if="choice.guess"
            class="absolute top-2.5 left-2.5 rounded-chrome-xs bg-fg px-[7px] text-[11px] leading-5 font-bold text-page"
          >Best guess</span>
          <span
            v-if="choice.durationSeconds"
            class="absolute right-2.5 bottom-2.5 rounded-chrome-xs bg-black/70 px-[7px] text-xs leading-5 font-semibold text-white tabular-nums"
          >{{ formatTimestamp(choice.durationSeconds) }}</span>
          <span v-if="picking === choice.id" class="absolute inset-0 flex items-center justify-center bg-black/45">
            <UIcon name="i-lucide-loader-circle" class="size-6 text-white motion-safe:animate-spin" />
          </span>
        </span>
        <span class="mt-3 block truncate font-medium" :class="compact ? 'text-[13px] text-white' : 'text-sm text-fg'">{{ choice.name }}</span>
        <span v-if="choice.note" class="mt-0.5 block truncate" :class="[compact ? 'text-xs' : 'text-[13px]', choice.guess || choice.current ? (compact ? 'text-white/70' : 'text-fg-3') : compact ? 'text-white/50' : 'text-fg-4']">
          {{ choice.note }}
        </span>
      </button>
    </div>

    <button
      v-if="changing"
      type="button"
      class="h-8 rounded-chrome px-3 text-[13px] font-medium transition-colors"
      :class="compact ? 'text-white/70 hover:text-white' : 'text-fg-3 hover:bg-raised hover:text-fg'"
      :disabled="picking !== null"
      @click="emit('cancel')"
    >
      Keep the current reel
    </button>
  </div>
</template>

<style scoped>
.pick-cover {
  transition:
    transform 200ms ease,
    box-shadow 200ms ease;
}

.pick-cover.is-ringed {
  box-shadow: 0 0 0 2px var(--av-fg);
}

.pick-card:hover .pick-cover,
.pick-card:focus-visible .pick-cover {
  transform: translateY(-3px);
  box-shadow: 0 0 0 2px var(--av-fg-3);
}

.pick-card:hover .pick-cover.is-ringed,
.pick-card:focus-visible .pick-cover.is-ringed {
  box-shadow: 0 0 0 2px var(--av-fg);
}

.picker-rise {
  animation: picker-rise 400ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
}

@keyframes picker-rise {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pick-cover,
  .picker-rise {
    transition: none;
    animation: none;
  }
}
</style>
