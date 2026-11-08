<script setup lang="ts">
import type { ScrubberDot } from "~/features/review/player";
import { formatTimestamp } from "~/lib/mediaPreview";

const props = withDefaults(
  defineProps<{
    currentTime: number;
    duration: number;
    dots: ScrubberDot[];
    compact?: boolean;
  }>(),
  { compact: false },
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
    class="relative w-full touch-none select-none outline-none focus-visible:ring-1 focus-visible:ring-primary"
    :class="compact ? 'h-[14px]' : 'h-[18px]'"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @keydown="key"
  >
    <div class="absolute inset-x-0 h-[3px] rounded-[2px] bg-[#262626]" :class="compact ? 'top-[6px]' : 'top-2'" />
    <div class="absolute left-0 h-[3px] rounded-[2px] bg-[#fafafa]" :class="compact ? 'top-[6px]' : 'top-2'" :style="{ width: playhead }" />
    <button
      v-for="dot in dots"
      :key="dot.id"
      type="button"
      :aria-label="`${dot.open ? 'Open note' : 'Fixed note'} at ${formatTimestamp(dot.timeSeconds)}`"
      class="absolute box-border rounded-full border-2"
      :class="[
        compact ? 'top-[3px] -ml-1 size-[9px]' : 'top-1 -ml-[5px] size-[11px]',
        dot.open ? 'border-[#facc15] bg-transparent' : 'border-[#737373] bg-[#737373]',
      ]"
      :style="{ left: pct(dot.timeSeconds) }"
      @pointerdown.stop
      @click="emit('seek', dot.timeSeconds)"
    />
    <span
      class="pointer-events-none absolute rounded-full bg-[#fafafa]"
      :class="compact ? 'top-px -ml-1.5 size-3 shadow-[0_0_0_3px_#000]' : 'top-0.5 -ml-[7px] size-[14px] shadow-[0_0_0_3px_#050505]'"
      :style="{ left: playhead }"
    />
  </div>
</template>
