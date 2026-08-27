<script setup lang="ts">
import ReelInspectBar from "~/components/reels/editor/ReelInspectBar.vue";
import ReelTimelineHeader from "~/components/reels/editor/ReelTimelineHeader.vue";
import ReelTimelineLane from "~/components/reels/editor/ReelTimelineLane.vue";
import type {
  ReelTimelineController,
  TimelineBlockModel,
} from "~/composables/useReelTimeline";

const props = defineProps<{
  timeline: ReelTimelineController;
  currentTime: number;
  isPlaying: boolean;
}>();

const emit = defineEmits<{
  seek: [seconds: number];
  togglePlay: [];
}>();

const tlBodyRef = ref<HTMLElement | null>(null);
let disconnectTimelineObserver: (() => void) | undefined;

watch(tlBodyRef, (element) => {
  disconnectTimelineObserver?.();
  disconnectTimelineObserver =
    props.timeline.observeTimelineWidth(element) ?? undefined;
});

onBeforeUnmount(() => {
  disconnectTimelineObserver?.();
});

function handleLaneDrag(
  event: PointerEvent,
  block: TimelineBlockModel,
  kind: Parameters<typeof props.timeline.onBlockPointerDown>[2],
): void {
  props.timeline.onBlockPointerDown(event, block, kind);
}
</script>

<template>
  <section
    class="reel-timeline relative flex-none bg-[#14151b] shadow-[0_-8px_28px_rgb(11_12_16/0.16)]"
    style="
      --tl-shot: #3d78ef;
      --tl-cap: #6f64f0;
      --tl-pic: #c9821c;
      --tl-music: #c2578c;
    "
    aria-label="Reel timeline"
  >
    <ReelInspectBar
      class="absolute right-5 bottom-full z-8 mb-3"
      :panel="timeline.panel.value"
      :caption-count="timeline.captionCount.value"
      @close="timeline.closePanel()"
    />

    <ReelTimelineHeader
      :current-time="currentTime"
      :total="timeline.total.value"
      :running="timeline.isRunning.value"
      :is-playing="isPlaying"
      :sel-kind="timeline.selKind.value"
      :selection-name="timeline.selectionMeta.value.name"
      :selection-kind-label="timeline.selectionMeta.value.kindLabel"
      :selection-icon="timeline.selectionMeta.value.icon"
      :ripple="timeline.ripple.value"
      :tools="timeline.tools.value"
      :delete-hint="timeline.deleteHint.value"
      :active-panel="timeline.panel.value"
      :current-beat="timeline.currentBeat.value"
      :active-lane="timeline.activeLane.value"
      @toggle-play="emit('togglePlay')"
      @step-back="timeline.stepEvent(-1)"
      @step-forward="timeline.stepEvent(1)"
      @seek-top="timeline.seekToTop()"
      @dismiss-ripple="timeline.dismissRipple()"
      @tool-click="timeline.onToolClick($event)"
    />

    <div ref="tlBodyRef" class="relative pr-3 pb-4 pl-2">
      <div class="flex h-[18px] items-end">
        <div class="w-24 shrink-0" />
        <div class="relative h-full min-w-0 flex-1">
          <div
            v-for="tick in timeline.ticks.value"
            :key="tick.sec"
            class="absolute bottom-0 w-px bg-white/16"
            :class="tick.big ? 'h-[9px]' : 'h-[5px]'"
            :style="{ left: `${timeline.geometry.value.x(tick.sec)}px` }"
          >
            <span
              v-if="tick.label"
              class="absolute bottom-[9px] left-1 text-[9.5px] font-semibold tabular-nums whitespace-nowrap text-[#6b6b78]"
            >
              {{ tick.label }}
            </span>
          </div>
        </div>
      </div>

      <ReelTimelineLane
        v-for="lane in timeline.lanes.value"
        :key="lane.k"
        :lane="lane"
        :geometry="timeline.geometry.value"
        :running="timeline.isRunning.value"
        :show-drop="timeline.dropIdx.value >= 0 && Boolean(timeline.drag.value)"
        :drop-left="timeline.dropLeft.value"
        @block-drag="(event, block, kind) => handleLaneDrag(event, block, kind)"
      />

      <div
        class="pointer-events-none absolute top-2.5 bottom-4 z-5 w-[1.5px] bg-white"
        :style="{ left: `${timeline.playheadLeft.value}px` }"
      >
        <span
          class="absolute -top-1 -left-1 size-[9px] rounded-[2px] bg-white"
        />
      </div>
    </div>
  </section>
</template>
