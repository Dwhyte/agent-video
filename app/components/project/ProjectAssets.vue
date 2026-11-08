<script setup lang="ts">
import type { TableColumn, TableRow } from "@nuxt/ui/components/Table.vue";
import PreviewRing from "~/components/project/PreviewRing.vue";
import type { AssetFilter, AssetSort, ProjectAssetView, ProjectUploadTile } from "~/features/review/projectPage";
import { assetCounts, kindIcon, kindLabel, projectTabs } from "~/features/review/projectPage";
import { formatTimestamp } from "~/lib/mediaPreview";

type AssetRow = {
  id: string;
  filename: string;
  kindLabel: string;
  coverUrl: string | null;
  icon: string;
  modified: string;
  isMain: boolean;
  /** "upload" = still sending from this tab; "pending"/"processing" = preview being made. */
  working: "upload" | "pending" | "processing" | null;
};

const columns: TableColumn<AssetRow>[] = [
  {
    id: "mark",
    header: "",
    meta: { class: { th: "w-10 pe-0", td: "w-10 pe-0" } },
  },
  { accessorKey: "filename", header: "Name" },
  {
    accessorKey: "kindLabel",
    header: "Kind",
    meta: { class: { th: "w-40", td: "w-40 whitespace-nowrap" } },
  },
  {
    accessorKey: "modified",
    header: "Modified",
    meta: { class: { th: "w-32", td: "w-32 whitespace-nowrap" } },
  },
  {
    id: "remove",
    header: "",
    meta: { class: { th: "w-28", td: "w-28 text-end" } },
  },
];

const tableUi = {
  base: "w-full min-w-[640px] table-fixed",
  th: "px-2 py-2 text-start text-[13px] font-medium text-[#737373]",
  td: "px-2 py-2.5 text-[13px] text-[#a3a3a3]",
  thead: "[&_tr]:cursor-default",
  tr: "cursor-pointer hover:bg-[#141414]",
  separator: "bg-[#262626]",
};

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
  projectId: string;
  uploads?: ProjectUploadTile[];
}>();

// Bytes are done but the preview/cover is still being made (create-shadow).
function previewWorking(asset: ProjectAssetView): boolean {
  return !asset.coverUrl && (asset.previewState === "pending" || asset.previewState === "processing");
}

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
  remove: [id: string];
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
const pageViews = usePageViewStore();
const layout = ref<"grid" | "list">("grid");

function assetViewKey(): string {
  return `project-assets:${props.projectId}`;
}

function readLayout(): void {
  layout.value = pageViews.viewFor(assetViewKey(), "grid");
}

function setLayout(mode: "grid" | "list"): void {
  layout.value = mode;
  pageViews.setView(assetViewKey(), mode);
}

onMounted(readLayout);
watch(() => props.projectId, readLayout);

const rows = computed<AssetRow[]>(() => [
  ...(props.uploads ?? []).map((upload) => ({
    id: `upload-${upload.id}`,
    filename: upload.filename,
    kindLabel: `${kindLabel(upload.kind)} · ${upload.percent >= 100 ? "finishing" : `uploading ${upload.percent}%`}`,
    coverUrl: null,
    icon: kindIcon(upload.kind),
    modified: "Just now",
    isMain: false,
    working: "upload" as const,
  })),
  ...props.visible.map((asset) => ({
    id: asset.id,
    filename: asset.filename,
    kindLabel: rowKind(asset),
    coverUrl: asset.coverUrl,
    icon: kindIcon(asset.kind),
    modified: modifiedLabel(asset.createdAt),
    isMain: asset.isMain,
    working: previewWorking(asset) ? (asset.previewState === "processing" ? ("processing" as const) : ("pending" as const)) : null,
  })),
]);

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

function rowKind(asset: ProjectAssetView): string {
  const label = kindLabel(asset.kind);

  if (previewWorking(asset)) {
    return `${label} · ${asset.previewState === "processing" ? "making preview" : "queued"}`;
  }

  if ((asset.kind === "broll" || asset.kind === "audio") && asset.durationSeconds != null) {
    return `${label} · ${formatTimestamp(asset.durationSeconds)}`;
  }

  return label;
}

function modifiedLabel(iso: string): string {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const now = new Date();
  const elapsedMinutes = Math.floor((now.getTime() - date.getTime()) / 60000);

  if (elapsedMinutes < 1) {
    return "Now";
  }

  if (elapsedMinutes < 60) {
    return `${elapsedMinutes} min ago`;
  }

  if (date.toDateString() === now.toDateString()) {
    return `${Math.floor(elapsedMinutes / 60)}h ago`;
  }

  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const daySpan = Math.floor((start(now) - start(date)) / 86_400_000);

  if (daySpan > 0 && daySpan < 7) {
    return date.toLocaleDateString(undefined, { weekday: "short" });
  }

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function onRowSelect(event: Event, row: TableRow<AssetRow>): void {
  const target = event.target;

  if (row.original.working === "upload") {
    return;
  }

  if (target instanceof Element && (target.closest("[data-asset-remove]") || target.closest("[data-asset-select]"))) {
    return;
  }

  emit("open", row.original.id);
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
      <div
        v-if="assets.length > 0"
        class="flex h-8 items-center gap-0.5 rounded-chrome bg-[#141414] p-0.5"
        role="group"
        aria-label="Layout"
      >
        <UButton
          type="button"
          icon="i-lucide-layout-grid"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          aria-label="Grid view"
          :aria-pressed="layout === 'grid'"
          class="chrome-segment rounded-chrome-xs"
          :class="layout === 'grid' ? 'chrome-segment-on' : undefined"
          :ui="{ leadingIcon: 'chrome-icon-13' }"
          @click="setLayout('grid')"
        />
        <UButton
          type="button"
          icon="i-lucide-list"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          aria-label="List view"
          :aria-pressed="layout === 'list'"
          class="chrome-segment rounded-chrome-xs"
          :class="layout === 'list' ? 'chrome-segment-on' : undefined"
          :ui="{ leadingIcon: 'chrome-icon-13' }"
          @click="setLayout('list')"
        />
      </div>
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
      <div
        v-if="assets.length > 0"
        class="flex h-8 items-center gap-0.5 rounded-chrome bg-[#141414] p-0.5"
        role="group"
        aria-label="Layout"
      >
        <UButton
          type="button"
          icon="i-lucide-layout-grid"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          aria-label="Grid view"
          :aria-pressed="layout === 'grid'"
          class="chrome-segment rounded-chrome-xs"
          :class="layout === 'grid' ? 'chrome-segment-on' : undefined"
          :ui="{ leadingIcon: 'chrome-icon-13' }"
          @click="setLayout('grid')"
        />
        <UButton
          type="button"
          icon="i-lucide-list"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          aria-label="List view"
          :aria-pressed="layout === 'list'"
          class="chrome-segment rounded-chrome-xs"
          :class="layout === 'list' ? 'chrome-segment-on' : undefined"
          :ui="{ leadingIcon: 'chrome-icon-13' }"
          @click="setLayout('list')"
        />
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
      <div
        v-if="layout === 'list'"
        class="overflow-x-auto"
        :class="dragging ? 'rounded-[10px] shadow-[inset_0_0_0_1px_#737373]' : undefined"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="onDrop"
      >
        <UTable v-if="rows.length > 0" :data="rows" :columns="columns" :ui="tableUi" class="asset-table" @select="onRowSelect">
          <template #mark-cell="{ row }">
            <span class="flex size-4 items-center justify-center" data-asset-select @click.stop>
              <UCheckbox
                v-if="row.original.working !== 'upload'"
                :model-value="picked.includes(row.original.id)"
                color="neutral"
                size="sm"
                :aria-label="`Select ${row.original.filename}`"
                :ui="{ base: 'size-4! rounded-[3px]!' }"
                @update:model-value="emit('toggle', row.original.id)"
              />
            </span>
          </template>
          <template #filename-cell="{ row }">
            <div class="flex min-w-0 items-center" :data-row-working="row.original.working ?? undefined">
              <span class="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-[#1c1c1c]">
                <img v-if="row.original.coverUrl" :src="row.original.coverUrl" alt="" class="size-full object-cover" />
                <UIcon v-else :name="row.original.icon" class="size-3.5 text-[#737373]" />
              </span>
              <span class="ms-2.5 truncate font-medium text-[#fafafa]">{{ row.original.filename }}</span>
              <span v-if="row.original.isMain" class="ms-2 flex h-4 shrink-0 items-center rounded bg-[#fafafa] px-1 text-[10px] font-semibold text-[#0a0a0a]">Main</span>
            </div>
          </template>
          <template #kindLabel-cell="{ row }">
            {{ row.original.kindLabel }}
          </template>
          <template #modified-cell="{ row }">
            {{ row.original.modified }}
          </template>
          <template #remove-cell="{ row }">
            <UButton
              v-if="row.original.working !== 'upload'"
              type="button"
              icon="i-lucide-trash-2"
              label="Remove"
              color="neutral"
              variant="ghost"
              size="xs"
              data-asset-remove
              class="h-7 rounded-chrome px-2 text-[13px] text-[#a3a3a3] hover:bg-[#3a1515] hover:text-[#f87171]"
              :ui="{ leadingIcon: 'size-3.5' }"
              @click.stop="emit('remove', row.original.id)"
            />
          </template>
        </UTable>
      </div>
      <TransitionGroup v-else tag="div" name="asset-in" class="grid grid-cols-3 gap-x-1.5 gap-y-3 md:grid-cols-10 md:gap-x-2 md:gap-y-3">
        <div key="drop" class="flex min-w-0 flex-col gap-1">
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
          v-for="upload in uploads ?? []"
          :key="`upload-${upload.id}`"
          class="flex min-w-0 flex-col gap-1"
          role="status"
          :aria-label="`Uploading ${upload.filename}, ${upload.percent}%`"
        >
          <span class="relative flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden rounded-[10px] bg-[#1c1c1c]">
            <PreviewRing />
            <UIcon :name="kindIcon(upload.kind)" class="size-4 text-[#525252]" />
            <span class="text-[11px] font-medium text-[#a3a3a3] tabular-nums">
              {{ upload.percent >= 100 ? "Finishing" : `${upload.percent}%` }}
            </span>
          </span>
          <span class="truncate px-0.5 text-[11px] text-[#737373]">{{ upload.filename }}</span>
        </div>
        <div
          v-for="(ghost, index) in assets.length === 0 && !(uploads?.length) ? ghosts : []"
          :key="`ghost-${index}`"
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
            <img v-if="asset.coverUrl" :src="asset.coverUrl" :alt="asset.filename" class="tile-cover absolute inset-0 size-full object-cover" />
            <span v-else class="flex flex-col items-center gap-1">
              <UIcon :name="kindIcon(asset.kind)" class="size-4" :class="previewWorking(asset) ? 'text-[#525252]' : 'text-[#404040]'" />
              <span v-if="previewWorking(asset)" class="text-[11px] font-medium text-[#a3a3a3]">
                {{ asset.previewState === "processing" ? "Making preview" : "Queued" }}
              </span>
            </span>
            <PreviewRing v-if="previewWorking(asset)" :dim="asset.previewState === 'pending'" />
            <span class="absolute bottom-1 left-1 flex h-4 items-center rounded bg-black/65 px-1 text-[10px] font-semibold">{{ asset.badge }}</span>
            <span v-if="asset.isMain" class="absolute top-1 left-1 flex h-4 items-center rounded bg-[#fafafa] px-1 text-[10px] font-semibold text-[#0a0a0a]">Main</span>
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
      </TransitionGroup>
    </div>
  </div>
</template>

<style>
/* Cover fades in when the preview lands (tile was showing the edge trace). */
.tile-cover {
  animation: tile-cover-in 0.5s ease-out;
}

@keyframes tile-cover-in {
  from {
    opacity: 0;
  }
}

/* List mode: a bright segment runs along the bottom edge of rows still uploading or processing. */
.asset-table tbody tr:has([data-row-working]) {
  background-image: linear-gradient(90deg, transparent, #6a78ff 45%, #c7cdff 55%, transparent);
  background-size: 40% 1.5px;
  background-repeat: no-repeat;
  background-position: -100% 100%;
  animation:
    upload-row-in 320ms ease,
    row-trace 1.6s linear infinite;
}

.asset-table tbody tr:has([data-row-working="pending"]) {
  animation:
    upload-row-in 320ms ease,
    row-trace 2.6s linear infinite;
}

@keyframes row-trace {
  to {
    background-position: 200% 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .asset-table tbody tr:has([data-row-working]) {
    animation: row-trace 6s linear infinite;
  }
}

.asset-table tbody tr {
  animation: upload-row-in 320ms ease;
}

@keyframes upload-row-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

.asset-in-enter-active,
.asset-in-move {
  transition:
    opacity 280ms ease,
    transform 280ms ease;
}

.asset-in-enter-from {
  opacity: 0;
  transform: translateY(-8px);
}

@media (prefers-reduced-motion: reduce) {
  .asset-table tbody tr,
  .asset-in-enter-active,
  .asset-in-move {
    animation: none;
    transition: none;
  }
}
</style>
