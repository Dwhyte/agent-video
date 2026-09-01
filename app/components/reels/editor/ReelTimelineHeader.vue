<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import { formatTimestamp } from "~/lib/mediaUpload";

const props = defineProps<{
  currentTime: number;
  total: number;
  running: boolean;
  isPlaying: boolean;
  selKind: string | null;
  selectionName: string;
  selectionKindLabel: string;
  selectionIcon: string;
  ripple: string | null;
  tools: Array<{
    k: string;
    label: string;
    lucideIcon: string;
    queued: boolean;
    panel?: string;
  }>;
  deleteHint: string;
  activePanel?: string | null;
  currentBeat?: { text: string; lane: string } | null;
  activeLane?: string | null;
}>();

const emit = defineEmits<{
  togglePlay: [];
  stepBack: [];
  stepForward: [];
  seekTop: [];
  dismissRipple: [];
  toolClick: [tool: (typeof props.tools)[number]];
}>();

const laneColor = computed(() => {
  switch (props.activeLane) {
    case "shot":
      return "#3d78ef";
    case "cap":
      return "#6f64f0";
    case "pic":
      return "#c9821c";
    case "music":
      return "#c2578c";
    default:
      return "#2142e7";
  }
});

const transportButtons = computed(() => [
  {
    key: "play",
    icon: props.isPlaying ? "lucide:pause" : "lucide:play",
    label: props.isPlaying ? "Pause" : "Play",
    action: () => emit("togglePlay"),
  },
  {
    key: "prev",
    icon: "lucide:skip-back",
    label: "Previous change",
    action: () => emit("stepBack"),
  },
  {
    key: "next",
    icon: "lucide:skip-forward",
    label: "Next change",
    action: () => emit("stepForward"),
  },
  {
    key: "top",
    icon: "lucide:arrow-up-to-line",
    label: "Back to the top",
    action: () => emit("seekTop"),
  },
]);
</script>

<template>
  <div
    class="flex h-[38px] shrink-0 items-center gap-2.5 border-b border-white/[0.07] pr-3.5 pl-2"
  >
    <div class="flex shrink-0 items-center gap-px text-[#ececef]">
      <v-btn
        v-for="button in transportButtons"
        :key="button.key"
        :icon="button.icon"
        variant="text"
        rounded="lg"
        density="compact"
        size="small"
        class="reel-timeline-transport"
        :aria-label="button.label"
        :disabled="running"
        @click="button.action"
      />
    </div>

    <div class="flex shrink-0 items-baseline gap-1 pl-1 tabular-nums">
      <span class="text-xs font-semibold text-white">
        {{ formatTimestamp(currentTime) }}
      </span>
      <span class="text-[11px] text-[#6b6b78]">
        / {{ formatTimestamp(total) }}
      </span>
    </div>

    <div
      v-if="ripple && !running"
      class="flex h-6 min-w-0 flex-[0_1_auto] items-center gap-[7px] rounded-[7px] bg-[rgba(201,130,28,0.16)] px-1 pl-2.5 text-[11.5px] font-medium text-[#e9b463]"
    >
      <IconifyIcon name="lucide:arrow-right" class="size-[13px] shrink-0" />
      <span class="min-w-0 truncate">{{ ripple }}</span>
      <v-btn
        icon="lucide:x"
        variant="text"
        density="compact"
        size="x-small"
        class="reel-timeline-dismiss shrink-0 opacity-65"
        aria-label="Dismiss"
        @click="emit('dismissRipple')"
      />
    </div>

    <div
      v-else-if="!running"
      class="flex min-w-0 flex-[0_1_auto] items-center gap-2 overflow-hidden px-0.5"
    >
      <span
        v-if="selKind && selectionIcon"
        class="grid size-5 shrink-0 place-items-center rounded-md bg-white/[0.08] text-white"
      >
        <IconifyIcon :name="selectionIcon" class="size-3" />
      </span>
      <span
        class="min-w-0 max-w-[290px] truncate text-xs tracking-tight"
        :class="selKind ? 'font-semibold text-white' : 'font-normal text-[#6b6b78]'"
      >
        {{ selectionName }}
      </span>
      <span
        v-if="selKind && selectionKindLabel"
        class="shrink-0 text-[11px] whitespace-nowrap text-[#6b6b78]"
      >
        {{ selectionKindLabel }}
      </span>
    </div>

    <div
      v-else
      class="flex min-w-0 flex-[0_1_auto] items-center gap-2 overflow-hidden"
    >
      <span
        v-if="activeLane"
        class="size-1.5 shrink-0 animate-pulse rounded-full"
        :style="{ background: laneColor }"
      />
      <span class="min-w-0 truncate text-[11.5px] font-medium text-[#d9d9df]">
        {{ currentBeat?.text ?? "Filling in as it decides" }}
      </span>
    </div>

    <div class="min-w-2 flex-1" />

    <div
      v-if="selKind && !running"
      class="reel-timeline-tools flex min-w-0 flex-[0_1_auto] items-center overflow-x-auto border-l border-white/[0.07] pl-2"
    >
      <v-btn
        v-for="tool in tools"
        :key="tool.k"
        variant="text"
        density="compact"
        slim
        rounded="lg"
        :height="26"
        class="reel-timeline-tool text-none shrink-0 font-medium tracking-tight"
        :class="activePanel && tool.panel === activePanel ? 'reel-timeline-tool--active' : undefined"
        @click="emit('toolClick', tool)"
      >
        <template #prepend>
          <span class="relative grid place-items-center">
            <v-icon :icon="tool.lucideIcon" size="14" />
            <span
              v-if="tool.queued"
              class="absolute -top-0.5 -right-1 size-[5px] rounded-full bg-[#e0a341]"
            />
          </span>
        </template>
        {{ tool.label }}
      </v-btn>
    </div>

    <div
      v-if="deleteHint && selKind && !running"
      class="flex shrink-0 items-center pr-0.5 pl-2 text-[10px] whitespace-nowrap text-[#6b6b78]"
    >
      {{ deleteHint }}
    </div>
  </div>
</template>

<style scoped>
.reel-timeline-transport.v-btn {
  width: 28px;
  height: 28px;
  color: inherit;
}

.reel-timeline-transport :deep(.v-icon) {
  font-size: 15px;
}

.reel-timeline-dismiss.v-btn {
  width: 18px;
  height: 18px;
  color: inherit;
}

.reel-timeline-tools::-webkit-scrollbar {
  height: 0;
}

.reel-timeline-tool.v-btn {
  min-width: 0;
  padding-inline: 9px;
  font-size: 11px;
  letter-spacing: -0.005em;
  color: #d9d9df;
}

.reel-timeline-tool.v-btn:hover,
.reel-timeline-tool--active.v-btn {
  background: rgb(255 255 255 / 0.12);
}

.reel-timeline-tool--active.v-btn {
  color: #fff;
}

.reel-timeline-tool :deep(.v-btn__prepend) {
  margin-inline-end: 6px;
}

.reel-timeline-tool :deep(.v-icon) {
  color: inherit;
}
</style>
