<script setup lang="ts">
import type { AssetFilter, AssetSort, ProjectAssetView } from "~/features/review/projectPage";
import { assetCounts, kindIcon, projectTabs } from "~/features/review/projectPage";

const props = defineProps<{
  assets: ProjectAssetView[];
  visible: ProjectAssetView[];
  filter: AssetFilter;
  query: string;
  sort: AssetSort;
  selecting: boolean;
  picked: string[];
  summary: string;
  filtered: boolean;
}>();

const emit = defineEmits<{
  "update:filter": [AssetFilter];
  "update:query": [string];
  cycleSort: [];
  toggleSelect: [];
  selectAll: [];
  upload: [files: File[]];
  toggle: [id: string];
  open: [id: string];
  openFilter: [];
}>();

const ghostIcons = [
  "i-lucide-image",
  "i-lucide-audio-lines",
  "i-lucide-film",
  "i-lucide-file-image",
  "i-lucide-film",
  "i-lucide-image",
  "i-lucide-audio-lines",
  "i-lucide-film",
  "i-lucide-image",
];
const ghostWidths = ["68%", "81%", "59%", "72%", "85%", "63%", "76%", "89%", "67%", "80%", "58%", "71%", "84%", "62%", "75%", "88%", "66%", "79%", "57%", "70%", "83%", "61%", "74%", "87%", "65%", "78%", "56%", "69%", "82%"];
const ghosts = ghostWidths.map((width, index) => ({
  icon: ghostIcons[index % ghostIcons.length] ?? "i-lucide-image",
  width,
  opacity: index < 9 ? 0.7 : index < 19 ? 0.35 : 0.12,
}));

const chips = projectTabs();
const counts = computed(() => assetCounts(props.assets));
const allOn = computed(() => props.visible.length > 0 && props.visible.every((asset) => props.picked.includes(asset.id)));
const rowOpen = ref(false);
const dragging = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const sortLabel = computed(() => {
  if (props.sort === "old") {
    return "Sort by oldest";
  }

  if (props.sort === "name") {
    return "Sort by name";
  }

  return "Sort by newest";
});

function onTile(asset: ProjectAssetView): void {
  if (props.selecting) {
    emit("toggle", asset.id);
    return;
  }

  emit("open", asset.id);
}

function sendFiles(files: File[]): void {
  if (files.length > 0) {
    emit("upload", files);
  }
}

function pickFiles(event: Event): void {
  const input = event.target as HTMLInputElement;
  sendFiles(Array.from(input.files ?? []));
  input.value = "";
}

function onDrop(event: DragEvent): void {
  dragging.value = false;
  sendFiles(Array.from(event.dataTransfer?.files ?? []));
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-3.5 px-4 pt-3 md:px-8 md:pt-5">
    <div class="hidden items-center gap-1.5 md:flex">
      <template v-if="assets.length === 0">
        <span
          v-for="chip in chips"
          :key="chip.id"
          class="flex h-[26px] items-center rounded-full px-[9px] text-xs font-medium text-[#525252] shadow-[inset_0_0_0_1px_#1c1c1c]"
        >
          {{ chip.label }}
        </span>
      </template>
      <UButton
        v-for="chip in chips"
        v-else
        :key="chip.id"
        type="button"
        color="neutral"
        :variant="filter === chip.id ? 'solid' : 'outline'"
        size="xs"
        class="h-[26px] rounded-full px-[9px] text-xs font-medium"
        :class="filter === chip.id ? 'bg-[#fafafa] text-[#0a0a0a] shadow-[inset_0_0_0_1px_#fafafa] hover:bg-white' : 'bg-transparent text-[#d4d4d4] shadow-[inset_0_0_0_1px_#262626]'"
        @click="emit('update:filter', chip.id)"
      >
        {{ chip.label }}
        <span :class="filter === chip.id ? 'text-[#525252]' : 'text-[#737373]'">{{ counts[chip.id] }}</span>
      </UButton>
      <div class="flex-1" />
      <label
        class="flex h-8 w-[300px] items-center gap-2 rounded-chrome px-[11px] text-[13px] focus-within:shadow-[inset_0_0_0_1px_#0011ff]"
        :class="assets.length === 0 ? 'text-[#404040] shadow-[inset_0_0_0_1px_#1c1c1c]' : 'text-[#737373] shadow-[inset_0_0_0_1px_#2a2a2a]'"
      >
        <UIcon name="i-lucide-search" class="size-[15px] shrink-0" />
        <input
          :value="query"
          type="search"
          placeholder="Filter assets"
          aria-label="Filter assets"
          class="min-w-0 flex-1 bg-transparent text-[13px] text-[#fafafa] outline-none placeholder:text-current"
          @input="emit('update:query', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <UButton
        v-if="assets.length > 0"
        type="button"
        icon="i-lucide-arrow-down-up"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        :aria-label="sortLabel"
        class="size-7 rounded-chrome text-[#a3a3a3]"
        @click="emit('cycleSort')"
      />
      <UButton
        v-if="assets.length > 0"
        type="button"
        icon="i-lucide-square-check"
        color="neutral"
        variant="solid"
        size="sm"
        class="h-8 rounded-chrome px-3 text-[13px] font-medium text-[#fafafa]"
        :class="selecting ? 'bg-[#333333] hover:bg-[#333333]' : 'bg-[#262626] hover:bg-[#2e2e2e]'"
        @click="emit('toggleSelect')"
      >
        {{ selecting ? "Done" : "Select" }}
      </UButton>
      <UButton
        type="button"
        icon="i-lucide-upload"
        color="neutral"
        variant="solid"
        size="sm"
        class="h-8 rounded-chrome ps-3 pe-3.5 text-[13px]"
        :class="assets.length === 0 ? 'bg-[#fafafa] font-semibold text-[#0a0a0a] hover:bg-white' : 'bg-[#262626] font-medium text-[#fafafa] hover:bg-[#2e2e2e]'"
        @click="fileInput?.click()"
      >
        Upload
      </UButton>
    </div>

    <div class="flex items-center gap-1.5 md:hidden">
      <div class="min-w-0 flex-1 leading-snug">
        <p class="font-medium">{{ filtered ? `${visible.length} of ${assets.length} assets` : `${assets.length} assets` }}</p>
        <p class="text-xs text-[#737373]">{{ summary }}</p>
      </div>
      <UButton
        type="button"
        icon="i-lucide-ellipsis-vertical"
        color="neutral"
        variant="solid"
        square
        aria-label="More options"
        class="size-10 rounded-xl"
        :class="rowOpen ? 'bg-[#fafafa] text-[#0a0a0a]' : 'bg-[#262626] text-[#fafafa]'"
        @click="rowOpen = !rowOpen"
      />
    </div>
    <div v-if="rowOpen" class="flex items-center md:hidden">
      <UButton
        type="button"
        color="neutral"
        variant="ghost"
        square
        aria-label="Select"
        class="size-11"
        @click="emit('selectAll')"
      >
        <span
          class="flex size-5 items-center justify-center rounded-[5px] shadow-[inset_0_0_0_1.5px_#fafafa]"
          :class="picked.length > 0 ? 'bg-[#0011ff] shadow-none' : 'bg-transparent'"
        >
          <UIcon v-if="picked.length > 0" :name="allOn ? 'i-lucide-check' : 'i-lucide-minus'" class="size-3.5 text-white" />
        </span>
      </UButton>
      <div class="flex-1" />
      <UButton
        type="button"
        icon="i-lucide-sliders-horizontal"
        color="neutral"
        variant="ghost"
        square
        aria-label="Filter"
        class="relative size-11"
        :class="filtered ? 'text-[#6a78ff]' : 'text-[#fafafa]'"
        @click="emit('openFilter')"
      />
      <UButton
        type="button"
        icon="i-lucide-upload"
        color="neutral"
        variant="ghost"
        square
        aria-label="Upload"
        class="size-11 text-[#fafafa]"
        @click="fileInput?.click()"
      />
    </div>

    <input ref="fileInput" type="file" multiple class="hidden" @change="pickFiles" />

    <p v-if="assets.length > 0 && visible.length === 0" class="text-sm text-[#a3a3a3]">No files in this view.</p>
    <div class="min-h-0 flex-1 overflow-y-auto pb-28">
      <div class="grid grid-cols-3 gap-x-1.5 gap-y-3 md:grid-cols-10 md:gap-x-2 md:gap-y-3">
        <div class="flex min-w-0 flex-col gap-1">
          <button
            type="button"
            class="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-[7px] border border-dashed text-[11px] font-medium transition-colors"
            :class="dragging ? 'border-[#737373] text-[#fafafa]' : 'border-[#333] text-[#a3a3a3] hover:border-[#737373] hover:text-[#fafafa]'"
            @click="fileInput?.click()"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="onDrop"
          >
            <UIcon name="i-lucide-plus" class="size-4" />
            Drop files
          </button>
          <span class="text-xs text-[#737373]">Clips, music, logos</span>
        </div>
        <div
          v-for="(ghost, index) in assets.length === 0 ? ghosts : []"
          :key="index"
          class="hidden min-w-0 flex-col gap-1 md:flex"
          :style="{ opacity: ghost.opacity }"
        >
          <div class="relative flex aspect-square items-center justify-center rounded-[7px] bg-[#141414]">
            <UIcon :name="ghost.icon" class="size-3.5 text-[#262626]" />
            <span class="absolute bottom-1.5 left-1.5 h-3.5 w-[26px] rounded bg-[#1c1c1c]" />
          </div>
          <span class="mt-1 h-2 rounded bg-[#161616]" :style="{ width: ghost.width }" />
        </div>
        <button
          v-for="asset in visible"
          :key="asset.id"
          type="button"
          class="flex min-w-0 flex-col gap-1 text-start"
          @click="onTile(asset)"
        >
          <span
            class="relative flex aspect-square items-center justify-center overflow-hidden rounded-[10px] bg-[#1c1c1c]"
            :class="picked.includes(asset.id) ? 'shadow-[0_0_0_2px_#6a78ff]' : undefined"
          >
            <img v-if="asset.coverUrl" :src="asset.coverUrl" :alt="asset.filename" class="absolute inset-0 size-full object-cover" />
            <UIcon v-else :name="kindIcon(asset.kind)" class="size-4 text-[#404040]" />
            <span class="absolute bottom-1 left-1 flex h-4 items-center rounded bg-black/65 px-1 text-[10px] font-semibold">{{ asset.badge }}</span>
            <span v-if="asset.used && !selecting" class="absolute top-1.5 right-1.5 size-2 rounded-full bg-[#6a78ff]" />
            <span
              v-if="selecting"
              class="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full md:size-5"
              :class="picked.includes(asset.id) ? 'bg-[#0011ff]' : 'bg-black/40 shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.7)]'"
            >
              <UIcon v-if="picked.includes(asset.id)" name="i-lucide-check" class="size-3 text-white" />
            </span>
          </span>
          <span class="truncate px-0.5 text-[11px] text-[#a3a3a3] md:text-[11px]">{{ asset.filename }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
