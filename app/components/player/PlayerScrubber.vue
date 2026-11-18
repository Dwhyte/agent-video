<script setup lang="ts">
import type { ScrubberDot } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";

const props = withDefaults(
  defineProps<{
    currentTime: number;
    duration: number;
    dots: ScrubberDot[];
    compact?: boolean;
    /** Drawn over the video: white track and playhead, fixed colors in both themes. */
    overlay?: boolean;
    /** Phone video (10d): 24px row, 4px track, 12px markers, 14px playhead. */
    phone?: boolean;
  }>(),
  { compact: false, overlay: false, phone: false },
);

const emit = defineEmits<{ seek: [seconds: number] }>();

const track = ref<HTMLElement | null>(null);
const dragging = ref(false);

const pct = (seconds: number): string => (props.duration > 0 ? `${Math.min(100, Math.max(0, (seconds / props.duration) * 100))}%` : "0%");
const playhead = computed(() => pct(props.currentTime));

function timeAt(clientX: number): number {
  const rect = track.value?.getBoundingClientRect();

  if (!rect || rect.width === 0 || props.duration <= 0) {
    return 0;
  }

  return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * props.duration;
}

function down(event: PointerEvent): void {
  dragging.value = true;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  emit("seek", timeAt(event.clientX));
}

function move(event: PointerEvent): void {
  if (dragging.value) {
    emit("seek", timeAt(event.clientX));
  }
}

function up(): void {
  dragging.value = false;
}

function key(event: KeyboardEvent): void {
  const step = event.shiftKey ? 5 : 1;

  if (event.key === "ArrowRight") {
    emit("seek", Math.min(props.duration, props.currentTime + step));
    event.preventDefault();
  } else if (event.key === "ArrowLeft") {
    emit("seek", Math.max(0, props.currentTime - step));
    event.preventDefault();
  }
}
</script>

<template>
  <div
    ref="track"
    role="slider"
    tabindex="0"
    aria-label="Seek"
    :aria-valuemin="0"
    :aria-valuemax="Math.round(duration)"
    :aria-valuenow="Math.round(currentTime)"
    :aria-valuetext="formatTimestamp(currentTime)"
    class="relative w-full cursor-pointer touch-none select-none rounded-[2px] outline-none focus-visible:ring-1 focus-visible:ring-primary"
    :class="phone ? 'h-6' : compact ? 'h-[14px]' : 'h-[18px]'"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @keydown="key"
  >
    <div
      class="absolute inset-x-0 rounded-[2px]"
      :class="[phone ? 'top-2.5 h-1' : compact ? 'top-[6px] h-[3px]' : 'top-2 h-[3px]', phone ? 'bg-white/30' : overlay ? 'bg-white/25' : 'bg-line']"
    />
    <div
      class="absolute left-0 rounded-[2px]"
      :class="[phone ? 'top-2.5 h-1' : compact ? 'top-[6px] h-[3px]' : 'top-2 h-[3px]', overlay ? 'bg-white' : 'bg-fg']"
      :style="{ width: playhead }"
    />
    <button
      v-for="dot in dots"
      :key="dot.id"
      type="button"
      :aria-label="`${dot.open ? 'Open note' : 'Fixed note'} at ${formatTimestamp(dot.timeSeconds)}`"
      class="absolute box-border rounded-full"
      :class="[
        phone ? 'top-1.5 -ml-1.5 size-3 border-[2.5px]' : compact ? 'top-[3px] -ml-1 size-[9px] border-2' : 'top-1 -ml-[5px] size-[11px] border-2',
        phone && dot.open
          ? 'border-[#fbbf24] bg-black/35'
          : dot.open
          ? overlay ? 'border-[#fbbf24] bg-transparent' : 'border-warn-fill bg-transparent'
          : overlay ? 'border-white/70 bg-white/70' : 'border-fg-4 bg-fg-4',
      ]"
      :style="{ left: pct(dot.timeSeconds) }"
      @pointerdown.stop
      @click="emit('seek', dot.timeSeconds)"
    />
    <span
      class="pointer-events-none absolute rounded-full"
      :class="
        phone
          ? 'top-[5px] -ml-[7px] size-[14px] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.4)]'
          : overlay
          ? 'top-[3px] -ml-1.5 size-3 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.4)]'
          : compact
            ? 'top-px -ml-1.5 size-3 bg-fg shadow-[0_0_0_3px_var(--av-page)]'
            : 'top-0.5 -ml-[7px] size-[14px] bg-fg shadow-[0_0_0_3px_var(--av-page)]'
      "
      :style="{ left: playhead }"
    />
  </div>
</template>
