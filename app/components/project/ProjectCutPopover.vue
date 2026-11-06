<script setup lang="ts">
import type { ProjectCutRow } from "~/features/review/projectPage";
import { cutTicks, kindIcon } from "~/features/review/projectPage";
import { formatTimestamp } from "~/lib/mediaPreview";

const props = defineProps<{
  row: ProjectCutRow;
  duration: number;
}>();

const emit = defineEmits<{
  open: [];
}>();

const playing = ref(false);
const media = ref<HTMLMediaElement | null>(null);
const visual = computed(() => props.row.kind === "broll" || props.row.kind === "gif" || props.row.kind === "image");
const ticks = computed(() => cutTicks(props.duration).filter((tick) => tick.edge === "mid"));

function marker(time: number): string {
  if (props.duration <= 0) {
    return "0%";
  }

  return `${Math.min(98, (time / props.duration) * 100)}%`;
}

function toggle(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
  const element = media.value;

  if (!element) {
    return;
  }

  if (element.paused) {
    void element.play();
    playing.value = true;
    return;
  }

  element.pause();
  playing.value = false;
}

function stop(): void {
  media.value?.pause();
  playing.value = false;
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,200px)_minmax(0,1fr)] items-center gap-4 rounded-[10px] px-2.5 py-2 hover:bg-[#141414]">
    <button type="button" class="flex min-w-0 items-center gap-2.5 text-start" @click="emit('open')">
      <UIcon :name="kindIcon(row.kind)" class="size-3.5 shrink-0 text-[#737373]" />
      <span class="min-w-0 flex-1 truncate text-[13px] text-[#fafafa]">{{ row.filename }}</span>
      <span class="shrink-0 text-[11px] text-[#737373] tabular-nums">{{ row.span }}</span>
    </button>
    <UPopover
      mode="hover"
      :open-delay="80"
      :close-delay="140"
      :content="{ side: 'top', align: 'start', sideOffset: 10 }"
      :ui="{ content: 'w-[260px] overflow-hidden rounded-xl bg-[#171717] p-0 shadow-[0_0_0_1px_#2a2a2a,0_16px_40px_rgba(0,0,0,0.6)] ring-0' }"
      @update:open="(open) => { if (!open) stop() }"
    >
      <div class="relative h-8 cursor-pointer overflow-hidden rounded-lg bg-[#121212] shadow-[inset_0_0_0_1px_#1c1c1c]">
        <span
          v-for="tick in ticks"
          :key="tick.left"
          class="absolute top-0 bottom-0 w-px bg-[#1f1f1f]"
          :style="{ left: tick.left }"
        />
        <span
          v-for="point in row.points"
          :key="point"
          class="absolute top-0 bottom-0 w-2 rounded-md bg-[#6a78ff]"
          :style="{ left: marker(point) }"
        />
      </div>
      <template #content>
        <div v-if="visual" class="relative flex h-[146px] items-center justify-center bg-[#141414]">
          <img v-if="row.coverUrl" :src="row.coverUrl" :alt="row.filename" class="absolute inset-0 size-full object-cover" />
          <UIcon v-else :name="kindIcon(row.kind)" class="size-7 text-[#404040]" />
          <button
            v-if="row.kind !== 'image' && row.mediaUrl"
            type="button"
            class="relative flex size-11 items-center justify-center rounded-full bg-black/60 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]"
            :aria-label="playing ? 'Pause' : 'Play'"
            @click="toggle"
          >
            <UIcon :name="playing ? 'i-lucide-pause' : 'i-lucide-play'" class="size-4" />
          </button>
          <video
            v-if="row.kind !== 'image' && row.mediaUrl"
            ref="media"
            :src="row.mediaUrl"
            class="hidden"
            @ended="playing = false"
          />
        </div>
        <div v-else class="flex items-center gap-3 px-3.5 pt-3.5">
          <button
            type="button"
            class="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#fafafa] text-[#0a0a0a]"
            :aria-label="playing ? 'Pause' : 'Play'"
            :disabled="!row.mediaUrl"
            @click="toggle"
          >
            <UIcon :name="playing ? 'i-lucide-pause' : 'i-lucide-play'" class="size-3.5" />
          </button>
          <span class="text-xs text-[#a3a3a3]">{{ row.span }}</span>
          <audio v-if="row.mediaUrl" ref="media" :src="row.mediaUrl" class="hidden" @ended="playing = false" />
        </div>
        <div class="flex items-center gap-2 px-3.5 py-2.5">
          <span class="min-w-0 flex-1 truncate text-xs font-medium text-[#fafafa]">{{ row.filename }}</span>
          <span class="text-[11px] text-[#737373] tabular-nums">{{ formatTimestamp(row.points[0] ?? 0) }}</span>
        </div>
      </template>
    </UPopover>
  </div>
</template>
