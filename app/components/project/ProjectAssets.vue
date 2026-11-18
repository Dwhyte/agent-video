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
  th: "px-2 py-2 text-start text-[13px] font-medium text-fg-4",
  td: "px-2 py-2.5 text-[13px] text-fg-3",
  thead: "[&_tr]:cursor-default",
  tr: "cursor-pointer hover:bg-well",
  separator: "bg-line",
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
          class="flex h-[26px] items-center rounded-full px-[9px] text-xs font-medium text-fg-5 shadow-[inset_0_0_0_1px_var(--av-hairline)]"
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
        :class="filter === chip.id ? 'bg-fg text-page shadow-[inset_0_0_0_1px_var(--av-fg)] hover:bg-fg-max' : 'bg-transparent text-fg-2 shadow-[inset_0_0_0_1px_var(--av-line)]'"
        @click="emit('update:filter', chip.id)"
      >
        {{ chip.label }}
        <span :class="filter === chip.id ? 'text-fg-5' : 'text-fg-4'">{{ counts[chip.id] }}</span>
      </UButton>
      <div class="flex-1" />
      <label
        class="flex h-8 w-[300px] items-center gap-2 rounded-chrome px-[11px] text-[13px] focus-within:shadow-[inset_0_0_0_1px_#0011ff]"
        :class="assets.length === 0 ? 'text-fg-6 shadow-[inset_0_0_0_1px_var(--av-hairline)]' : 'text-fg-4 shadow-[inset_0_0_0_1px_var(--av-line-2)]'"
      >
        <UIcon name="i-lucide-search" class="size-[15px] shrink-0" />
        <input
          :value="query"
          type="search"
          placeholder="Filter assets"
          aria-label="Filter assets"
          class="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-current"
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
        class="size-7 rounded-chrome text-fg-3"
        @click="emit('cycleSort')"
      />
      <div
        v-if="assets.length > 0"
        class="flex h-8 items-center gap-0.5 rounded-chrome bg-well p-0.5"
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
        class="h-8 rounded-chrome px-3 text-[13px] font-medium text-fg"
        :class="selecting ? 'bg-line-strong hover:bg-line-strong' : 'bg-line hover:bg-line-2'"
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
        :class="assets.length === 0 ? 'bg-fg font-semibold text-page hover:bg-fg-max' : 'bg-line font-medium text-fg hover:bg-line-2'"
        @click="fileInput?.click()"
      >
        Upload
      </UButton>
    </div>

    <!-- Phone (2e): count and sort on the left, ⋮ opens the action row under it. -->
    <div class="flex items-center gap-2 md:hidden">
      <div class="min-w-0 flex-1 leading-[1.3]">
        <p class="text-[15px] font-medium text-fg">{{ filtered ? `${visible.length} of ${assets.length} assets` : `${assets.length} assets` }}</p>
        <p class="truncate text-xs text-fg-4">{{ summary }}</p>
      </div>
      <button
        type="button"
        aria-label="More options"
        :aria-expanded="rowOpen"
        class="flex size-10 shrink-0 items-center justify-center rounded-cover transition-colors duration-200"
        :class="rowOpen ? 'bg-fg text-page' : 'bg-line text-fg'"
        @click="rowOpen = !rowOpen"
      >
        <UIcon name="i-lucide-ellipsis-vertical" class="size-[18px]" />
      </button>
    </div>
    <div
      class="grid transition-[grid-template-rows,margin-top,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:hidden"
      :class="rowOpen ? 'mt-[-6px] grid-rows-[1fr] opacity-100' : '-mt-3.5 grid-rows-[0fr] opacity-0'"
      :inert="!rowOpen || undefined"
    >
      <div class="min-h-0 overflow-hidden">
        <div class="-mx-2.5 flex items-center">
          <button type="button" aria-label="Select" class="flex size-11 items-center justify-center" @click="emit('selectAll')">
            <span
              class="flex size-5 items-center justify-center rounded-[5px] transition-colors"
              :class="picked.length > 0 ? 'bg-[#0011ff]' : 'shadow-[inset_0_0_0_1.5px_var(--av-fg)]'"
            >
              <UIcon v-if="picked.length > 0" :name="allOn ? 'i-lucide-check' : 'i-lucide-minus'" class="size-3.5 text-white" />
            </span>
          </button>
          <div class="flex-1" />
          <button
            type="button"
            :aria-label="layout === 'grid' ? 'List view' : 'Grid view'"
            class="flex size-11 items-center justify-center text-fg"
            @click="setLayout(layout === 'grid' ? 'list' : 'grid')"
          >
            <UIcon :name="layout === 'grid' ? 'i-lucide-list' : 'i-lucide-layout-grid'" class="size-5" />
          </button>
          <button
            type="button"
            aria-label="Filter and sort"
            class="relative flex size-11 items-center justify-center"
            :class="filtered ? 'text-link' : 'text-fg'"
            @click="emit('openFilter')"
          >
            <UIcon name="i-lucide-sliders-horizontal" class="size-5" />
            <span v-if="filtered" class="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-link" />
          </button>
          <button type="button" aria-label="Upload" class="flex size-11 items-center justify-center text-fg" @click="fileInput?.click()">
            <UIcon name="i-lucide-upload" class="size-5" />
          </button>
        </div>
      </div>
    </div>

    <input ref="fileInput" type="file" multiple class="hidden" @change="pickFiles" />

    <p v-if="assets.length > 0 && visible.length === 0" class="text-sm text-fg-3">No files in this view.</p>
    <div class="min-h-0 flex-1 overflow-y-auto pb-28">
      <div
        v-if="layout === 'list'"
        class="overflow-x-auto"
        :class="dragging ? 'rounded-[10px] shadow-[inset_0_0_0_1px_var(--av-fg-4)]' : undefined"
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
              <span class="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-hairline">
                <img v-if="row.original.coverUrl" :src="row.original.coverUrl" alt="" class="size-full object-cover" />
                <UIcon v-else :name="row.original.icon" class="size-3.5 text-fg-4" />
              </span>
              <span class="ms-2.5 truncate font-medium text-fg">{{ row.original.filename }}</span>
              <span v-if="row.original.isMain" class="ms-2 flex h-4 shrink-0 items-center rounded bg-fg px-1 text-[10px] font-semibold text-page">Main</span>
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
              class="h-7 rounded-chrome px-2 text-[13px] text-fg-3 hover:bg-[#3a1515] hover:text-bad"
              :ui="{ leadingIcon: 'size-3.5' }"
              @click.stop="emit('remove', row.original.id)"
            />
          </template>
        </UTable>
      </div>
      <TransitionGroup v-else tag="div" name="asset-in" class="grid grid-cols-3 gap-x-1.5 gap-y-3.5 md:grid-cols-10 md:gap-x-2 md:gap-y-3">
        <div key="drop" class="flex min-w-0 flex-col gap-1">
          <button
            type="button"
            class="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-[7px] border border-dashed text-[11px] font-medium transition-colors"
            :class="dragging ? 'border-fg-4 text-fg' : 'border-line-strong text-fg-3 hover:border-fg-4 hover:text-fg'"
            @click="fileInput?.click()"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="onDrop"
          >
            <UIcon name="i-lucide-plus" class="size-4" />
            Drop files
          </button>
          <span class="text-xs text-fg-4">Clips, music, logos</span>
        </div>
        <div
          v-for="upload in uploads ?? []"
          :key="`upload-${upload.id}`"
          class="flex min-w-0 flex-col gap-1"
          role="status"
          :aria-label="`Uploading ${upload.filename}, ${upload.percent}%`"
        >
          <span class="relative flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden rounded-[10px] bg-hairline">
            <PreviewRing />
            <UIcon :name="kindIcon(upload.kind)" class="size-4 text-fg-5" />
            <span class="text-[11px] font-medium text-fg-3 tabular-nums">
              {{ upload.percent >= 100 ? "Finishing" : `${upload.percent}%` }}
            </span>
          </span>
          <span class="truncate px-0.5 text-[11px] text-fg-4">{{ upload.filename }}</span>
        </div>
        <div
          v-for="(ghost, index) in assets.length === 0 && !(uploads?.length) ? ghosts : []"
          :key="`ghost-${index}`"
          class="hidden min-w-0 flex-col gap-1 md:flex"
          :style="{ opacity: ghost.opacity }"
        >
          <div class="relative flex aspect-square items-center justify-center rounded-[7px] bg-well">
            <UIcon :name="ghost.icon" class="size-3.5 text-line" />
            <span class="absolute bottom-1.5 left-1.5 h-3.5 w-[26px] rounded bg-hairline" />
          </div>
          <span class="mt-1 h-2 rounded bg-well" :style="{ width: ghost.width }" />
        </div>
        <button
          v-for="asset in visible"
          :key="asset.id"
          type="button"
          class="flex min-w-0 flex-col gap-1 text-start"
          @click="onTile(asset)"
        >
          <span
            class="relative flex aspect-square items-center justify-center overflow-hidden rounded-[10px] bg-hairline"
            :class="picked.includes(asset.id) ? 'shadow-[0_0_0_2px_var(--av-link)]' : undefined"
          >
            <img v-if="asset.coverUrl" :src="asset.coverUrl" :alt="asset.filename" class="tile-cover absolute inset-0 size-full object-cover" />
            <span v-else class="flex flex-col items-center gap-1">
              <UIcon :name="kindIcon(asset.kind)" class="size-4" :class="previewWorking(asset) ? 'text-fg-5' : 'text-fg-6'" />
              <span v-if="previewWorking(asset)" class="text-[11px] font-medium text-fg-3">
                {{ asset.previewState === "processing" ? "Making preview" : "Queued" }}
              </span>
            </span>
            <PreviewRing v-if="previewWorking(asset)" :dim="asset.previewState === 'pending'" />
            <span class="absolute bottom-2 left-2 flex h-[18px] items-center rounded-[5px] bg-black/65 px-1.5 text-[11px] font-semibold text-white md:bottom-1 md:left-1 md:h-4 md:rounded md:px-1 md:text-[10px]">{{ asset.badge }}</span>
            <span v-if="asset.isMain" class="absolute top-1 left-1 flex h-4 items-center rounded bg-fg px-1 text-[10px] font-semibold text-page">Main</span>
            <span v-if="asset.used && !selecting" class="absolute top-1.5 right-1.5 size-2 rounded-full bg-link" />
            <span
              v-if="selecting"
              class="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full md:size-5"
              :class="picked.includes(asset.id) ? 'bg-[#0011ff]' : 'bg-black/40 shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.7)]'"
            >
              <UIcon v-if="picked.includes(asset.id)" name="i-lucide-check" class="size-3 text-white" />
            </span>
          </span>
          <span class="truncate px-0.5 text-xs text-fg-3 md:text-[11px]">{{ asset.filename }}</span>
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
  background-image: linear-gradient(90deg, transparent, var(--av-link) 45%, #c7cdff 55%, transparent);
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
