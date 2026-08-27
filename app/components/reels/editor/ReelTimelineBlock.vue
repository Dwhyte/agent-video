<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import { TIMELINE_FRAME_STRIP_WIDTH } from "~/lib/reels/timelineGeometry";
import type { TimelineBlockModel } from "~/composables/useReelTimeline";
import type { TimelineGeometry } from "~/lib/reels/timelineGeometry";

const props = defineProps<{
  block: TimelineBlockModel;
  geometry: TimelineGeometry;
  running: boolean;
  kindColor: string;
}>();

const emit = defineEmits<{
  drag: [
    event: PointerEvent,
    kind: "evmove" | "shotmove" | "musicmove",
  ];
  trimLeft: [event: PointerEvent];
  trimRight: [event: PointerEvent];
}>();

const leftPx = computed(() => `${props.geometry.x(props.block.at)}px`);
const widthPx = computed(() => `${props.geometry.blockWidth(props.block.len)}px`);

const showTrimHandles = computed(
  () => props.geometry.blockWidth(props.block.len) > 30,
);

const waveBars = computed(() => {
  const width = props.geometry.blockWidth(props.block.len);
  const count = Math.max(8, Math.round(width / 4));

  return Array.from({ length: count }, (_, index) => {
    const height =
      22 +
      Math.abs(Math.sin(index * 1.37) * 46) +
      Math.abs(Math.cos(index * 0.61) * 26);

    return Math.min(92, height);
  });
});

function onPointerDown(
  event: PointerEvent,
  kind: "evmove" | "shotmove" | "musicmove",
): void {
  emit("drag", event, kind);
}

function onTrimLeft(event: PointerEvent): void {
  event.preventDefault();
  event.stopPropagation();
  emit("trimLeft", event);
}

function onTrimRight(event: PointerEvent): void {
  event.preventDefault();
  event.stopPropagation();
  emit("trimRight", event);
}
</script>

<template>
  <div
    class="absolute inset-y-0 box-border overflow-hidden rounded-lg transition-[opacity,transform,box-shadow] duration-[280ms] ease-out"
    :class="[
      running ? 'cursor-default' : block.kind === 'shot' ? 'cursor-grab' : 'cursor-move',
      block.glow
        ? 'shadow-[0_0_0_2px_#fff,0_0_20px_var(--tl-glow)]'
        : block.selected
          ? 'shadow-[0_0_0_2px_#fff]'
          : 'shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]',
    ]"
    :style="{
      left: leftPx,
      width: widthPx,
      background: block.kind === 'shot' ? '#0e1015' : kindColor,
      border: `1px solid ${
        block.kind === 'shot'
          ? 'rgba(255,255,255,0.14)'
          : 'rgba(255,255,255,0.18)'
      }`,
      opacity: block.visible ? (running && !block.glow ? 0.8 : 1) : 0,
      transform: block.visible ? 'none' : 'scaleX(0.5)',
      transformOrigin: 'left',
      '--tl-glow': kindColor,
      pointerEvents: running ? 'none' : 'auto',
      zIndex: block.selected || block.glow ? 3 : 1,
    }"
    :title="block.title"
    @mousedown.prevent
    @pointerdown="onPointerDown($event, block.kind === 'shot' ? 'shotmove' : block.kind === 'music' ? 'musicmove' : 'evmove')"
  >
    <div
      class="pointer-events-none absolute inset-0"
      :style="{
        backgroundImage:
          block.kind === 'shot' && block.thumb
            ? block.thumb
            : 'linear-gradient(180deg,rgba(255,255,255,0.12),rgba(0,0,0,0.07))',
        backgroundSize:
          block.kind === 'shot'
            ? `${TIMELINE_FRAME_STRIP_WIDTH}px 100%`
            : 'auto',
        backgroundRepeat: block.kind === 'shot' ? 'repeat-x' : 'no-repeat',
      }"
    />

    <div
      v-if="block.kind === 'shot'"
      class="pointer-events-none absolute inset-0"
      :style="{
        backgroundImage: `repeating-linear-gradient(90deg, rgba(255,255,255,0.2) 0 1px, transparent 1px ${TIMELINE_FRAME_STRIP_WIDTH}px), repeating-linear-gradient(90deg, rgba(255,236,205,0.11) 0 ${TIMELINE_FRAME_STRIP_WIDTH / 2}px, rgba(120,140,175,0.11) ${TIMELINE_FRAME_STRIP_WIDTH / 2}px ${TIMELINE_FRAME_STRIP_WIDTH}px)`,
      }"
    />

    <div
      v-if="block.showWave"
      class="pointer-events-none absolute inset-y-0 right-2.5 left-[184px] flex items-center justify-between gap-px overflow-hidden"
    >
      <span
        v-for="(height, index) in waveBars"
        :key="index"
        class="w-0.5 shrink-0 rounded-sm bg-white/40"
        :style="{ height: `${height}%` }"
      />
    </div>

    <div
      v-if="block.showChip"
      class="pointer-events-none absolute bottom-1 left-2.5 flex max-w-[calc(100%-8px)] items-center gap-1 overflow-hidden rounded-[5px] bg-[rgba(10,11,15,0.72)] px-[7px] py-0 pl-[5px] text-[9.5px] font-semibold whitespace-nowrap text-[#f4f4f7] backdrop-blur-[4px]"
    >
      <span
        class="grid size-[13px] shrink-0 place-items-center rounded-[3px] text-[8.5px] font-bold text-white"
        :style="{ background: kindColor }"
      >
        {{ block.num }}
      </span>
      {{ block.chipText }}
    </div>

    <div
      v-if="block.showLabel"
      class="relative flex h-full min-w-0 items-center gap-1.5"
      :class="block.showTile ? 'pl-[5px]' : 'px-2'"
    >
      <span
        v-if="block.showTile"
        class="grid size-[15px] shrink-0 place-items-center rounded bg-[rgba(10,11,15,0.30)] text-white"
      >
        <IconifyIcon
          :name="block.kind === 'cap' ? 'lucide:type' : 'lucide:image'"
          class="size-[11px]"
        />
      </span>

      <span
        class="min-w-0 font-semibold text-white"
        :class="
          block.wrapFits
            ? 'line-clamp-2 text-[9px] leading-[1.14] tracking-tight'
            : block.oneLine
              ? 'truncate text-[10.5px] tracking-tight'
              : 'truncate text-[9px] tracking-tight'
        "
        :style="{ textShadow: '0 1px 2px rgba(0,0,0,0.22)' }"
      >
        {{ block.fitted }}
      </span>
    </div>

    <div
      v-if="block.trimLeft && !running && showTrimHandles"
      class="absolute top-[2.5px] bottom-[2.5px] left-0.5 w-1.5 cursor-ew-resize rounded-[3.5px] bg-[#b9aee0] shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
      @pointerdown="onTrimLeft"
    />

    <div
      v-if="block.trimRight && !running && showTrimHandles"
      class="absolute top-[2.5px] right-0.5 bottom-[2.5px] w-1.5 cursor-ew-resize rounded-[3.5px] bg-[#b9aee0] shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
      @pointerdown="onTrimRight"
    />
  </div>
</template>
