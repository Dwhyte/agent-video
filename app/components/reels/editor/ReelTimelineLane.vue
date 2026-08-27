<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import ReelTimelineBlock from "~/components/reels/editor/ReelTimelineBlock.vue";
import type {
  TimelineBlockModel,
  TimelineLaneModel,
} from "~/composables/useReelTimeline";
import type { TimelineGeometry } from "~/lib/reels/timelineGeometry";

const props = defineProps<{
  lane: TimelineLaneModel;
  geometry: TimelineGeometry;
  running: boolean;
  showDrop: boolean;
  dropLeft: number;
}>();

const emit = defineEmits<{
  blockDrag: [
    event: PointerEvent,
    block: TimelineBlockModel,
    kind: "evmove" | "evtrimL" | "evtrimR" | "shotmove" | "shottrim" | "musicmove",
  ];
}>();

function onBlockDrag(
  block: TimelineBlockModel,
  event: PointerEvent,
  kind: "evmove" | "shotmove" | "musicmove",
): void {
  emit("blockDrag", event, block, kind);
}

function onTrimLeft(block: TimelineBlockModel, event: PointerEvent): void {
  emit("blockDrag", event, block, "evtrimL");
}

function onTrimRight(block: TimelineBlockModel, event: PointerEvent): void {
  const kind = block.kind === "shot" ? "shottrim" : "evtrimR";
  emit("blockDrag", event, block, kind);
}
</script>

<template>
  <div
    class="flex items-center border-b border-white/[0.07]"
    :style="{ height: `${lane.height}px` }"
  >
    <div class="flex w-24 shrink-0 items-center gap-[7px] pr-2.5">
      <span
        class="grid size-5 shrink-0 place-items-center rounded-md bg-white/[0.07] text-white"
        :class="
          running && lane.activeDuringRun
            ? 'ring-2 ring-offset-1 ring-offset-[#14151b]'
            : undefined
        "
        :style="{
          color: lane.color,
          '--tw-ring-color': running && lane.activeDuringRun ? lane.color : undefined,
        }"
      >
        <IconifyIcon :name="lane.icon" class="size-[13px]" />
      </span>

      <div class="flex min-w-0 flex-1 flex-col gap-px">
        <div class="flex min-w-0 items-baseline gap-1.5">
          <span class="truncate text-[11.5px] font-medium text-[#d9d9df]">
            {{ lane.name }}
          </span>
          <span
            class="shrink-0 text-[10px] font-semibold tabular-nums text-[#6b6b78]"
          >
            {{ lane.count }}
          </span>
        </div>

        <span
          v-if="lane.sub"
          class="truncate text-[9px] tabular-nums"
          :class="lane.warn ? 'font-semibold text-[#e9b463]' : 'text-[#5c5c68]'"
          :title="lane.subTitle"
        >
          {{ lane.sub }}
        </span>
      </div>
    </div>

    <div
      class="relative min-w-0 flex-1 rounded-lg bg-white/[0.028]"
      :style="{ height: `${lane.height - 7}px` }"
    >
      <div
        v-if="lane.items.length === 0"
        class="flex h-full items-center pl-2.5 text-[10.5px] text-[#6b6b78]"
      >
        {{ lane.emptyText }}
      </div>

      <ReelTimelineBlock
        v-for="block in lane.items"
        :key="block.id"
        :block="block"
        :geometry="geometry"
        :running="running"
        :kind-color="lane.color"
        @drag="(event, kind) => onBlockDrag(block, event, kind)"
        @trim-left="onTrimLeft(block, $event)"
        @trim-right="onTrimRight(block, $event)"
      />

      <div
        v-if="showDrop && lane.k === 'shot'"
        class="absolute -top-[3px] -bottom-[3px] z-[4] w-[2.5px] rounded-sm bg-white"
        :style="{ left: `${dropLeft}px` }"
      />
    </div>
  </div>
</template>
