<script setup lang="ts">
import { formatTimestamp } from "~/lib/mediaUpload";

type EventKind = "cap" | "pic";

type DummyEvent = {
  id: string;
  ratio: number;
  kind: EventKind;
};

const MOCK_DURATION = 30;

const props = defineProps<{
  currentTime: number;
  duration: number;
  running: boolean;
  isPlaying: boolean;
}>();

const emit = defineEmits<{
  scrub: [seconds: number];
  togglePlay: [];
  stepBack: [];
  stepForward: [];
  pickMusic: [];
}>();

const trackRef = ref<HTMLElement | null>(null);
const isDragging = ref(false);
const selectedEventId = ref("ev-cap-1");

const DUMMY_EVENTS: DummyEvent[] = [
  { id: "ev-cap-1", ratio: 0.2 / MOCK_DURATION, kind: "cap" },
  { id: "ev-pic-1", ratio: 2.4 / MOCK_DURATION, kind: "pic" },
  { id: "ev-cap-2", ratio: 4.3 / MOCK_DURATION, kind: "cap" },
  { id: "ev-pic-2", ratio: 6.9 / MOCK_DURATION, kind: "pic" },
  { id: "ev-cap-3", ratio: 8.8 / MOCK_DURATION, kind: "cap" },
  { id: "ev-cap-4", ratio: 10.7 / MOCK_DURATION, kind: "cap" },
  { id: "ev-pic-3", ratio: 13.2 / MOCK_DURATION, kind: "pic" },
  { id: "ev-cap-5", ratio: 15.1 / MOCK_DURATION, kind: "cap" },
  { id: "ev-pic-4", ratio: 17.0 / MOCK_DURATION, kind: "pic" },
  { id: "ev-cap-6", ratio: 19.0 / MOCK_DURATION, kind: "cap" },
  { id: "ev-cap-7", ratio: 21.0 / MOCK_DURATION, kind: "cap" },
  { id: "ev-pic-5", ratio: 23.2 / MOCK_DURATION, kind: "pic" },
  { id: "ev-cap-8", ratio: 25.5 / MOCK_DURATION, kind: "cap" },
  { id: "ev-pic-6", ratio: 27.8 / MOCK_DURATION, kind: "pic" },
];

const KIND_TINT: Record<EventKind, string> = {
  cap: "#5b50e8",
  pic: "#b26a00",
};

const safeDuration = computed(() =>
  props.duration > 0 ? props.duration : MOCK_DURATION,
);
const shotCount = 3;

const shotSpanSeconds = computed(() => safeDuration.value / shotCount);

const activeShotIndex = computed(() => {
  const idx = Math.floor(props.currentTime / shotSpanSeconds.value);
  return Math.min(shotCount - 1, Math.max(0, idx));
});

const scaledEvents = computed(() =>
  DUMMY_EVENTS.map((event) => ({
    ...event,
    at: event.ratio * safeDuration.value,
  })),
);

const playheadLeft = computed(
  () => `${(props.currentTime / safeDuration.value) * 100}%`,
);

const captionTimeLabel = computed(() => formatTimestamp(props.currentTime));

function spanStyle(index: number): Record<string, string> {
  const spanWidth = 100 / shotCount;
  const left = index * spanWidth;

  return {
    left: `${left}%`,
    width: `${Math.max(spanWidth - 0.6, 0)}%`,
    background: index === activeShotIndex.value ? "#1a1a22" : "#c9c9d2",
  };
}

function tickStyle(event: DummyEvent): Record<string, string> {
  const selected = event.id === selectedEventId.value;

  return {
    left: `${event.ratio * 100}%`,
    width: "2px",
    height: selected ? "14px" : "9px",
    background: selected ? "#17171e" : KIND_TINT[event.kind],
  };
}

function seekFromClientX(clientX: number): void {
  const track = trackRef.value;

  if (!track || props.running) {
    return;
  }

  const rect = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const at = ratio * safeDuration.value;

  const nearest = scaledEvents.value.reduce<(typeof scaledEvents.value)[number] | null>(
    (best, event) => {
      if (!best) {
        return event;
      }

      return Math.abs(event.at - at) < Math.abs(best.at - at) ? event : best;
    },
    null,
  );

  if (nearest) {
    selectedEventId.value = nearest.id;
  }

  emit("scrub", at);
}

function onTrackClick(event: MouseEvent): void {
  seekFromClientX(event.clientX);
}

function onPointerDown(event: PointerEvent): void {
  if (props.running) {
    return;
  }

  isDragging.value = true;
  trackRef.value?.setPointerCapture(event.pointerId);
  seekFromClientX(event.clientX);
}

function onPointerMove(event: PointerEvent): void {
  if (!isDragging.value) {
    return;
  }

  seekFromClientX(event.clientX);
}

function onPointerUp(event: PointerEvent): void {
  if (!isDragging.value) {
    return;
  }

  isDragging.value = false;
  trackRef.value?.releasePointerCapture(event.pointerId);
}

watch(
  () => props.currentTime,
  (time) => {
    if (isDragging.value || scaledEvents.value.length === 0) {
      return;
    }

    const nearest = scaledEvents.value.reduce<
      (typeof scaledEvents.value)[number] | null
    >((best, event) => {
      if (!best) {
        return event;
      }

      return Math.abs(event.at - time) < Math.abs(best.at - time) ? event : best;
    }, null);

    const threshold = Math.max(0.6, safeDuration.value / 40);

    if (nearest && Math.abs(nearest.at - time) <= threshold) {
      selectedEventId.value = nearest.id;
    }
  },
);
</script>

<template>
  <div
    class="reel-scrubber mt-3 w-full shrink-0 px-0.5"
    aria-label="Timeline scrubber"
  >
    <div
      class="flex items-center gap-2.5 text-[11px] font-medium text-[#565662]"
    >
      <div class="flex shrink-0 items-center gap-0.5">
        <v-btn
          :icon="isPlaying ? 'lucide:pause' : 'lucide:play'"
          variant="text"
          rounded="lg"
          density="compact"
          size="small"
          class="reel-scrubber-action"
          :aria-label="isPlaying ? 'Pause' : 'Play'"
          :disabled="running"
          @click="emit('togglePlay')"
        />
        <v-btn
          icon="lucide:skip-back"
          variant="text"
          rounded="lg"
          density="compact"
          size="small"
          class="reel-scrubber-action"
          aria-label="Step back"
          :disabled="running"
          @click="emit('stepBack')"
        />
        <v-btn
          icon="lucide:skip-forward"
          variant="text"
          rounded="lg"
          density="compact"
          size="small"
          class="reel-scrubber-action"
          aria-label="Step forward"
          :disabled="running"
          @click="emit('stepForward')"
        />
        <v-btn
          icon="lucide:music"
          variant="text"
          rounded="lg"
          density="compact"
          size="small"
          class="reel-scrubber-action"
          aria-label="Music bed"
          :disabled="running"
          @click="emit('pickMusic')"
        />
      </div>

      <span class="shrink-0 tabular-nums">{{
        formatTimestamp(currentTime)
      }}</span>

      <div
        ref="trackRef"
        class="relative flex h-4 min-w-0 flex-1 items-center select-none"
        :class="running ? 'cursor-default' : 'cursor-pointer'"
        @click="onTrackClick"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      >
        <div
          class="absolute inset-x-0 h-1 rounded-[3px] bg-[#e7e7ec]"
          aria-hidden="true"
        />

        <div
          v-for="(_, index) in shotCount"
          :key="`span-${index}`"
          class="absolute h-1 rounded-[3px]"
          :style="spanStyle(index)"
          aria-hidden="true"
        />

        <template v-if="!running">
          <div
            v-for="event in DUMMY_EVENTS"
            :key="event.id"
            class="absolute top-1/2 z-1 -translate-x-1/2 -translate-y-1/2 rounded-[2px]"
            :style="tickStyle(event)"
            aria-hidden="true"
          />
        </template>

        <div
          class="absolute top-1/2 size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#1a1a22] bg-white"
          :style="{ left: playheadLeft }"
          aria-hidden="true"
        />
      </div>

      <span class="shrink-0 tabular-nums">{{
        formatTimestamp(safeDuration)
      }}</span>
    </div>

    <p class="mt-1.5 text-center text-[11px] text-[#9a9aa6]">
      <template v-if="running">Running signature…</template>
      <template v-else>
        Caption · {{ captionTimeLabel }} · output words · editable
      </template>
    </p>
  </div>
</template>

<style scoped>
.reel-scrubber-action.v-btn {
  width: 32px;
  height: 32px;
  color: #17171e;
}

.reel-scrubber-action :deep(.v-icon) {
  font-size: 16px;
}
</style>
