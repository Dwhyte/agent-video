<script setup lang="ts">
import ReelPickDrawer from "~/components/shell/ReelPickDrawer.vue";
import UploadTrayDrawer from "~/components/shell/UploadTrayDrawer.vue";
import { formatTimestamp, mediaBadgeLabel } from "~/lib/mediaPreview";
import { useProjectDraftStore, type DraftAsset } from "~/stores/projectDraft";

type AssetFilter = "all" | "video" | "image" | "audio";

const draft = useProjectDraftStore();
const filter = ref<AssetFilter>("all");
const selecting = ref(false);
const previewAsset = ref<DraftAsset | null>(null);
const confirmOpen = ref(false);

const previewOpen = computed({
  get: () => previewAsset.value !== null,
  set: (open: boolean) => {
    if (!open) {
      previewAsset.value = null;
    }
  },
});

const subtitle = computed(() => {
  const brief = draft.brief.trim();
  return brief !== "" ? brief : "Draft";
});

const assetSummary = computed(() => {
  const count = draft.counts.all;
  const countLabel = count === 1 ? "1 asset" : `${count} assets`;
  const totalSeconds = draft.assets.reduce(
    (sum, asset) => sum + (asset.durationSeconds ?? 0),
    0,
  );

  if (totalSeconds <= 0) {
    return countLabel;
  }

  return `${countLabel} · ${formatTimestamp(totalSeconds)}`;
});

const chips = computed(() => [
  { id: "all" as const, label: "All", icon: "i-lucide-layers", count: draft.counts.all },
  {
    id: "video" as const,
    label: "B-roll",
    icon: "i-lucide-clapperboard",
    count: draft.counts.videos,
  },
  {
    id: "image" as const,
    label: "Images",
    icon: "i-lucide-image",
    count: draft.counts.images,
  },
  {
    id: "audio" as const,
    label: "Audio",
    icon: "i-lucide-audio-lines",
    count: draft.counts.audio,
  },
]);

function isGif(name: string): boolean {
  return name.toLowerCase().endsWith(".gif");
}

function showsPreview(asset: DraftAsset): boolean {
  return asset.revealed && asset.kind === "image" && asset.previewUrl !== null;
}

function tileBadge(asset: DraftAsset): { icon: string; label: string } | null {
  if (asset.kind === "video") {
    return {
      icon: "i-lucide-film",
      label: mediaBadgeLabel(asset.name, asset.durationSeconds, "MP4"),
    };
  }

  if (asset.kind === "audio") {
    return {
      icon: "i-lucide-audio-lines",
      label: mediaBadgeLabel(asset.name, asset.durationSeconds, "AUD"),
    };
  }

  if (asset.kind === "image") {
    if (isGif(asset.name)) {
      return { icon: "i-lucide-sticker", label: "GIF" };
    }

    return { icon: "i-lucide-image", label: "IMG" };
  }

  return null;
}

function centerIcon(asset: DraftAsset): string {
  if (asset.kind === "video") {
    return "i-lucide-film";
  }

  if (asset.kind === "audio") {
    return "i-lucide-audio-lines";
  }

  return "i-lucide-file";
}

const visibleAssets = computed(() => {
  const source =
    filter.value === "all"
      ? draft.assets
      : draft.assets.filter((asset) => asset.kind === filter.value);

  return source.map((asset) => ({
    asset,
    preview: showsPreview(asset),
    badge: tileBadge(asset),
    icon: centerIcon(asset),
  }));
});

function toggleSelectMode(): void {
  selecting.value = !selecting.value;

  if (!selecting.value) {
    draft.clearAssetSelection();
  }
}

function onAssetClick(asset: DraftAsset): void {
  if (selecting.value) {
    draft.toggleAssetSelected(asset.id);
    return;
  }

  previewAsset.value = asset;
}

function confirmRemove(): void {
  const asset = previewAsset.value;

  if (!asset) {
    return;
  }

  draft.removeAssets([asset.id]);
  previewAsset.value = null;
  confirmOpen.value = false;
}

function removeSelected(): void {
  draft.removeSelectedAssets();
  selecting.value = false;
}
</script>

<template>
  <div class="draft-shell absolute inset-0 z-10 flex flex-col overflow-y-auto bg-default md:flex-row md:overflow-hidden">
    <section
      class="no-scrollbar flex w-full shrink-0 flex-col gap-[18px] border-default px-4 pt-4 pb-8 md:w-[440px] md:overflow-y-auto md:border-r md:px-6 md:pt-[22px] md:pb-28"
    >
      <div class="flex flex-col gap-0.5">
        <h1 class="text-[26px] leading-tight font-semibold tracking-tight text-highlighted">
          {{ draft.name }}
        </h1>
        <p class="text-[13px] text-muted">{{ subtitle }}</p>
      </div>

      <div class="relative aspect-[4/5] max-h-[70vh] overflow-hidden rounded-[18px] bg-elevated">
        <img
          v-if="draft.coverUrl"
          :key="draft.coverUrl"
          :src="draft.coverUrl"
          :alt="draft.name"
          decoding="sync"
          class="absolute inset-0 size-full object-cover"
          draggable="false"
        />
        <div
          v-else
          class="absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center text-muted"
        >
          <UIcon name="i-lucide-image" class="size-5" />
          <span class="text-[10px] text-dimmed">Latest version cover</span>
        </div>
        <div
          class="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.35),transparent_25%,transparent_55%,rgba(0,0,0,0.85))]"
        />
        <div class="pointer-events-none absolute inset-x-2.5 top-2.5 flex">
          <span class="flex h-[26px] items-center rounded-full bg-black/60 px-2.5 text-xs font-semibold text-white">
            Latest
          </span>
        </div>
        <span
          class="pointer-events-none absolute top-[45%] left-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white"
        >
          <UIcon name="i-lucide-play" class="size-5 translate-x-px" />
        </span>
        <div class="pointer-events-none absolute inset-x-3.5 bottom-3 flex items-end">
          <div class="min-w-0 leading-snug">
            <p class="text-[15px] font-semibold text-white">{{ draft.name }}</p>
            <p class="text-xs text-white/80">{{ assetSummary }}</p>
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-2.5">
        <p class="text-[13px] font-semibold text-muted">Versions</p>
        <div class="flex items-start gap-2.5">
          <div class="flex w-16 flex-col gap-1.5">
            <div class="relative aspect-[9/16] overflow-hidden rounded-[10px] bg-elevated ring-2 ring-inverted">
              <img
                v-if="draft.coverUrl"
                :key="draft.coverUrl"
                :src="draft.coverUrl"
                alt=""
                decoding="sync"
                class="absolute inset-0 size-full object-cover"
                draggable="false"
              />
            </div>
            <div class="flex flex-col leading-tight">
              <span class="text-xs font-semibold text-highlighted">Latest</span>
              <span class="text-[11px] text-dimmed">Draft</span>
            </div>
          </div>
          <span class="mx-1 w-px self-stretch bg-accented" />
          <div class="flex w-16 flex-col gap-1.5">
            <div class="relative aspect-[9/16] overflow-hidden rounded-[10px] bg-elevated ring ring-default ring-inset">
              <UIcon name="i-lucide-lock" class="absolute top-1 right-1 size-3 text-muted" />
            </div>
            <div class="flex flex-col leading-tight">
              <span class="text-xs font-semibold text-highlighted">Original</span>
              <span class="text-[11px] text-dimmed">Raw</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="no-scrollbar flex min-w-0 flex-1 flex-col gap-3.5 px-4 pt-4 pb-28 md:overflow-y-auto md:px-6 md:pt-[22px]">
      <div class="flex flex-wrap items-center gap-1.5">
        <h2 class="me-2 text-[15px] font-semibold text-highlighted">Assets</h2>
        <UButton
          v-for="chip in chips"
          :key="chip.id"
          :icon="chip.icon"
          color="neutral"
          :variant="filter === chip.id ? 'solid' : 'subtle'"
          size="xs"
          class="h-[30px] gap-1.5 rounded-full px-[11px] text-[13px] font-medium"
          :ui="{ leadingIcon: 'size-3.5' }"
          @click="filter = chip.id"
        >
          {{ chip.label }}
          <template #trailing>
            <span class="text-xs opacity-60">{{ chip.count }}</span>
          </template>
        </UButton>
        <div class="flex-1" />
        <UButton
          icon="i-lucide-square-check"
          label="Select"
          color="neutral"
          variant="soft"
          size="xs"
          class="h-[30px] rounded-[9px] px-[11px] text-[13px]"
          :class="selecting ? 'ring ring-inset ring-inverted' : ''"
          :ui="{ leadingIcon: 'size-3.5' }"
          @click="toggleSelectMode"
        />
      </div>

      <p v-if="draft.uploadError && !draft.trayOpen" class="text-sm text-error">
        {{ draft.uploadError }}
      </p>
      <div v-if="draft.assets.length === 0" class="text-sm text-muted">
        No files in this draft.
      </div>
      <div v-else-if="visibleAssets.length === 0" class="text-sm text-muted">
        No files in this view.
      </div>

      <div v-else class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        <article
          v-for="entry in visibleAssets"
          :key="entry.asset.id"
          class="flex min-w-0 flex-col gap-1.5"
        >
          <button
            type="button"
            class="group relative aspect-square overflow-hidden rounded-xl bg-elevated text-start"
            @click="onAssetClick(entry.asset)"
          >
            <Transition name="asset-reveal">
              <div v-if="entry.asset.revealed" class="absolute inset-0">
                <img
                  v-if="entry.preview && entry.asset.previewUrl"
                  :key="entry.asset.previewUrl"
                  :src="entry.asset.previewUrl"
                  :alt="entry.asset.name"
                  decoding="sync"
                  class="absolute inset-0 size-full object-cover"
                  draggable="false"
                />
                <span v-else class="absolute inset-0 flex items-center justify-center text-dimmed">
                  <UIcon :name="entry.icon" class="size-7" />
                </span>
                <span
                  v-if="entry.asset.id === draft.reelAssetId"
                  class="absolute top-1.5 left-1.5 flex h-5 items-center rounded-md bg-white px-1.5 text-[10px] font-semibold text-[#0a0a0a]"
                >
                  IN V3
                </span>
                <span
                  v-if="entry.badge && entry.badge.label !== ''"
                  class="absolute bottom-1.5 left-1.5 flex h-5 items-center gap-1 rounded-md bg-black px-1.5 text-[11px] font-semibold text-white"
                >
                  <UIcon :name="entry.badge.icon" class="size-2.5" />
                  {{ entry.badge.label }}
                </span>
              </div>
            </Transition>
            <span
              class="pointer-events-none absolute inset-0 rounded-xl ring-inset transition duration-200"
              :class="
                selecting && draft.isAssetSelected(entry.asset.id)
                  ? 'ring-2 ring-inverted'
                  : 'ring ring-default group-hover:ring-2 group-hover:ring-inverted'
              "
            />
            <span
              v-if="selecting"
              class="absolute top-1.5 right-1.5 flex size-[22px] items-center justify-center rounded-full ring-[1.5px] ring-inset"
              :class="
                draft.isAssetSelected(entry.asset.id)
                  ? 'bg-inverted ring-inverted'
                  : 'bg-black/40 ring-white/70'
              "
            >
              <UIcon
                v-if="draft.isAssetSelected(entry.asset.id)"
                name="i-lucide-check"
                class="size-3.5 text-inverted"
              />
            </span>
          </button>
          <p class="truncate px-0.5 text-xs text-muted">{{ entry.asset.name }}</p>
        </article>
      </div>
    </section>

    <div
      v-if="draft.selectedAssetCount > 0"
      class="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4"
    >
      <div class="pointer-events-auto flex h-14 items-center gap-1 rounded-full bg-white px-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.28)]">
        <button
          type="button"
          class="flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[#0a0a0a]"
          @click="toggleSelectMode"
        >
          Done
          <span class="flex size-5 items-center justify-center rounded-full bg-[#0a0a0a] text-[11px] font-semibold text-white tabular-nums">
            {{ draft.selectedAssetCount }}
          </span>
        </button>
        <button
          type="button"
          class="h-8 rounded-full bg-[#ffe4e6] px-3.5 text-sm font-medium text-[#e11d48]"
          @click="removeSelected"
        >
          Delete
        </button>
      </div>
    </div>

    <UModal v-model:open="previewOpen" :title="previewAsset?.name">
      <template #body>
        <img
          v-if="previewAsset?.previewUrl || previewAsset?.pickerUrl"
          :src="previewAsset.previewUrl ?? previewAsset.pickerUrl ?? undefined"
          :alt="previewAsset.name"
          class="max-h-[60vh] w-full rounded-xl object-contain"
        />
        <p v-else class="text-sm text-muted">This file is still uploading.</p>
      </template>
      <template #footer>
        <UButton
          color="error"
          variant="soft"
          label="Move to trash"
          @click="confirmOpen = true"
        />
      </template>
    </UModal>
    <UModal
      v-model:open="confirmOpen"
      title="Move 1 asset to trash?"
      description="It leaves this upload. Files already sent stay in the project until you cancel it."
    >
      <template #footer>
        <UButton color="neutral" variant="ghost" label="Keep" @click="confirmOpen = false" />
        <UButton color="error" label="Move to trash" @click="confirmRemove" />
      </template>
    </UModal>

    <ReelPickDrawer />
    <UploadTrayDrawer />
  </div>
</template>

<style scoped>
.draft-shell {
  animation: draft-shell-in 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.asset-reveal-enter-active {
  transition:
    opacity 280ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.asset-reveal-enter-from {
  opacity: 0;
  transform: scale(0.98);
}

@keyframes draft-shell-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .draft-shell,
  .asset-reveal-enter-active {
    animation: none;
    transition: none;
  }
}
</style>
