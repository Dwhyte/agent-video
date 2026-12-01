<script setup lang="ts">
import { formatFileSize } from "~/lib/folderMedia";
import { formatTimestamp } from "~/lib/mediaPreview";
import { useProjectDraftStore, type DraftAssetKind } from "~/stores/projectDraft";

const draft = useProjectDraftStore();

const drawerUi = {
  overlay: "bg-black/55",
  content:
    "z-[80] !flex !w-[520px] !max-w-[calc(100vw-1.5rem)] !flex-col !bg-well !text-fg",
};

const videos = computed(() =>
  draft.assets.filter((asset) => asset.kind === "video"),
);

function namesFor(kind: DraftAssetKind, excludeReel: boolean): string {
  return draft.assets
    .filter(
      (asset) => asset.kind === kind && (!excludeReel || asset.id !== draft.reelAssetId),
    )
    .map((asset) => asset.name)
    .join(", ");
}

const summaryRows = computed(() => [
  {
    label: "B-roll",
    icon: "i-lucide-film",
    count: draft.brollCount,
    files: namesFor("video", true),
  },
  {
    label: "Images & GIFs",
    icon: "i-lucide-image",
    count: draft.counts.images,
    files: namesFor("image", false),
  },
  {
    label: "Audio",
    icon: "i-lucide-audio-lines",
    count: draft.counts.audio,
    files: namesFor("audio", false),
  },
]);

const pickedBytes = computed(() => {
  const fileBytes = draft.files.reduce((total, file) => total + file.size, 0);

  if (fileBytes > 0) {
    return fileBytes;
  }

  return draft.folder?.bytes ?? 0;
});

const stepLabel = computed(() => {
  const countLabel =
    draft.counts.all === 1 ? "1 file" : `${draft.counts.all} files`;
  const base = `${draft.name} · step 2 of 2 · ${countLabel}`;

  if (pickedBytes.value <= 0) {
    return base;
  }

  return `${base} · ${formatFileSize(pickedBytes.value)}`;
});

function durationLabel(seconds: number | null): string {
  if (seconds == null) {
    return "";
  }

  return formatTimestamp(seconds);
}
</script>

<template>
  <UDrawer
    v-model:open="draft.pickOpen"
    direction="right"
    inset
    :handle="false"
    :dismissible="false"
    :overlay="true"
    :ui="drawerUi"
    @after:leave="draft.finishPickExit()"
  >
    <template #content>
      <div class="flex h-full min-h-0 w-full flex-col bg-well text-fg">
        <div class="flex flex-col gap-1 px-5 pt-5 pb-3">
          <p class="text-xs text-dimmed">{{ stepLabel }}</p>
          <h2 class="text-[22px] font-semibold tracking-tight text-highlighted">
            Which one is the reel?
          </h2>
          <p class="text-[13px] text-muted">
            Pick the finished video. The agent edits this one. Every other video becomes B-roll.
          </p>
        </div>

        <div class="no-scrollbar flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pb-4">
          <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div
              v-for="video in videos"
              :key="video.id"
              role="button"
              tabindex="0"
              class="flex min-w-0 cursor-pointer flex-col gap-1.5 text-start"
              :inert="draft.uploadStarted"
              @click="draft.selectReel(video.id)"
              @keydown.enter="draft.selectReel(video.id)"
              @keydown.space.prevent="draft.selectReel(video.id)"
            >
              <span class="group relative aspect-[9/16] overflow-hidden rounded-[11px] bg-elevated">
                <img
                  v-if="video.pickerUrl"
                  :key="video.pickerUrl"
                  :src="video.pickerUrl"
                  :alt="video.name"
                  decoding="sync"
                  class="absolute inset-0 size-full object-cover"
                  draggable="false"
                />
                <span
                  class="pointer-events-none absolute inset-0 rounded-[11px] ring-inset transition duration-200"
                  :class="
                    draft.reelAssetId === video.id
                      ? 'ring-2 ring-inverted'
                      : 'ring ring-default group-hover:ring-2 group-hover:ring-inverted'
                  "
                />
                <span
                  v-if="draft.reelAssetId === video.id"
                  class="absolute top-1.5 left-1.5 flex h-5 items-center rounded-md bg-inverted px-1.5 text-[10px] font-bold text-inverted"
                >
                  REEL
                </span>
                <span
                  v-if="durationLabel(video.durationSeconds)"
                  class="absolute right-1.5 bottom-1.5 rounded-md bg-default/70 px-1.5 text-[10px] font-semibold text-highlighted tabular-nums"
                >
                  {{ durationLabel(video.durationSeconds) }}
                </span>
              </span>
              <span
                class="truncate text-[11px]"
                :class="draft.reelAssetId === video.id ? 'text-highlighted' : 'text-dimmed'"
              >
                {{ video.name }}
              </span>
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <p class="text-sm font-semibold text-highlighted">Everything else</p>
            <div class="overflow-hidden rounded-xl bg-default ring ring-default ring-inset">
              <div
                v-for="row in summaryRows"
                :key="row.label"
                class="flex h-12 items-center gap-3 border-b border-default px-3.5 last:border-b-0"
                :title="row.files"
              >
                <UIcon :name="row.icon" class="size-4 text-muted" />
                <span class="flex-1 text-sm font-medium text-highlighted">{{ row.label }}</span>
                <span class="text-[13px] text-muted">{{ row.count }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="flex gap-2 border-t border-default px-5 py-3.5">
          <UButton
            type="button"
            color="neutral"
            variant="soft"
            label="Back"
            class="h-[42px] px-4"
            :disabled="draft.uploadStarted"
            @click="draft.backToFiles()"
          />
          <UButton
            type="button"
            color="primary"
            variant="solid"
            label="Create project"
            class="h-[42px] flex-1 justify-center"
            :loading="draft.uploadStarted"
            @click="draft.confirmPick()"
          />
        </div>
      </div>
    </template>
  </UDrawer>
</template>
