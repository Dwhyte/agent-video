<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import { formatTimestamp } from "~/lib/mediaPreview";
import { menuDangerItem, menuUi } from "~/lib/menuUi";
import type { DraftAsset } from "~/stores/projectDraft";

/** Every file on the reel: the reel itself first, then B-roll, images and sound. */
export type PlayerAsset = {
  id: string;
  filename: string;
  mediaType: string;
  coverUrl: string | null;
  durationSeconds: number | null;
  isReel: boolean;
};

const props = defineProps<{
  assets: PlayerAsset[];
  /** Still on their way up from this tab. */
  uploading: DraftAsset[];
  /** The run is over: files that didn't finish can be retried or skipped. */
  retryReady: boolean;
  retrying: string | null;
  /** Can't be skipped (the only video). */
  locked: string[];
  busy: string | null;
  phone?: boolean;
}>();

const emit = defineEmits<{
  makeReel: [takeId: string];
  remove: [takeId: string];
  retryUpload: [assetId: string];
  skipUpload: [assetId: string];
}>();

function uploadLabel(asset: DraftAsset): string {
  if (asset.failed) return "Didn't finish";
  if (asset.id === props.retrying) return "Retrying…";
  if (asset.finishing) return "Finishing…";
  return "Uploading…";
}

const sorted = computed(() => [...props.assets].sort((left, right) => Number(right.isReel) - Number(left.isReel)));

function isVideo(asset: PlayerAsset): boolean {
  return asset.mediaType.startsWith("video/");
}

function badge(asset: PlayerAsset): string | null {
  if (asset.mediaType === "image/gif" || asset.filename.toLowerCase().endsWith(".gif")) {
    return "GIF";
  }

  return isVideo(asset) && asset.durationSeconds ? formatTimestamp(asset.durationSeconds) : null;
}

function items(asset: PlayerAsset): DropdownMenuItem[][] {
  return [
    ...(isVideo(asset) && !asset.isReel
      ? [[{ label: "Make this the reel", icon: "i-lucide-clapperboard", onSelect: () => emit("makeReel", asset.id) }]]
      : []),
    [
      {
        label: "Remove",
        icon: "i-lucide-trash-2",
        class: menuDangerItem,
        ui: { itemLeadingIcon: "text-[#dc2626]" },
        disabled: asset.isReel,
        onSelect: () => emit("remove", asset.id),
      },
    ],
  ];
}

const kindIcon = (mediaType: string): string =>
  mediaType.startsWith("video/") ? "i-lucide-film" : mediaType.startsWith("audio/") ? "i-lucide-audio-lines" : "i-lucide-image";
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto px-3.5 pt-3 pb-4 lg:px-5 lg:pt-[18px]">
    <p v-if="sorted.length === 0 && uploading.length === 0" class="py-6 text-center text-xs text-fg-4">No files yet.</p>

    <div class="grid grid-cols-3 gap-x-2.5 gap-y-3.5" :class="phone ? 'grid-cols-3' : 'xl:grid-cols-4'">
      <div v-for="asset in sorted" :key="asset.id" class="group flex min-w-0 flex-col gap-1.5">
        <div class="relative aspect-[9/16] overflow-hidden rounded-chrome bg-subtle shadow-[inset_0_0_0_1px_var(--av-line)]">
          <img v-if="asset.coverUrl" :src="asset.coverUrl" alt="" class="size-full object-cover" draggable="false" />
          <span v-else class="flex size-full items-center justify-center text-fg-4">
            <UIcon :name="kindIcon(asset.mediaType)" class="size-4" />
          </span>
          <span
            v-if="asset.isReel"
            class="absolute top-1.5 left-1.5 rounded-[5px] bg-link px-1.5 text-[10px] leading-[18px] font-semibold text-white"
          >Reel</span>
          <span
            v-if="badge(asset)"
            class="absolute bottom-1.5 left-1.5 rounded-[5px] bg-black/60 px-1.5 text-[10px] leading-[18px] font-semibold text-white tabular-nums"
          >{{ badge(asset) }}</span>
          <span v-if="busy === asset.id" class="absolute inset-0 flex items-center justify-center bg-black/40">
            <UIcon name="i-lucide-loader-circle" class="size-5 text-white motion-safe:animate-spin" />
          </span>
          <UDropdownMenu :items="items(asset)" :content="{ align: 'end', sideOffset: 4 }" :ui="menuUi">
            <button
              type="button"
              :aria-label="`More for ${asset.filename}`"
              class="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-chrome-sm bg-black/55 text-white opacity-0 outline-none transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
              :class="phone ? 'opacity-100' : ''"
            >
              <UIcon name="i-lucide-ellipsis" class="size-4" />
            </button>
          </UDropdownMenu>
        </div>
        <span class="truncate text-xs text-fg-3" :title="asset.filename">{{ asset.filename }}</span>
      </div>

      <div v-for="asset in uploading" :key="asset.id" class="flex min-w-0 flex-col gap-1.5">
        <div
          class="relative aspect-[9/16] overflow-hidden rounded-chrome bg-subtle"
          :class="asset.failed ? 'shadow-[inset_0_0_0_2px_var(--av-warn-fill)]' : 'shadow-[inset_0_0_0_1px_var(--av-line)]'"
        >
          <img v-if="asset.previewUrl ?? asset.pickerUrl" :src="(asset.previewUrl ?? asset.pickerUrl)!" alt="" class="size-full object-cover opacity-50" draggable="false" />
          <span class="absolute inset-x-0 bottom-0 h-[3px] bg-black/30">
            <span class="block h-full bg-white transition-[width] duration-300" :style="{ width: `${asset.percent}%` }" />
          </span>
          <span v-if="asset.failed" class="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/55 px-1.5 text-white">
            <UIcon name="i-lucide-triangle-alert" class="size-4" />
            <template v-if="retryReady">
              <button
                type="button"
                class="flex h-7 w-full max-w-[84px] items-center justify-center gap-1 rounded-chrome-sm bg-white text-[11px] font-semibold text-black disabled:opacity-50"
                :class="phone ? 'h-9' : ''"
                :disabled="retrying !== null"
                @click="emit('retryUpload', asset.id)"
              >
                <UIcon name="i-lucide-rotate-ccw" class="size-3" />
                Retry
              </button>
              <button
                v-if="!locked.includes(asset.id)"
                type="button"
                class="flex h-7 w-full max-w-[84px] items-center justify-center rounded-chrome-sm text-[11px] font-medium text-white/80 hover:bg-white/15 hover:text-white disabled:opacity-50"
                :class="phone ? 'h-9' : ''"
                :disabled="retrying !== null"
                @click="emit('skipUpload', asset.id)"
              >
                Skip
              </button>
            </template>
          </span>
          <span v-else-if="asset.finishing || asset.id === retrying" class="absolute inset-0 flex items-center justify-center bg-black/30 text-white">
            <UIcon name="i-lucide-loader-circle" class="size-4 motion-safe:animate-spin" />
          </span>
        </div>
        <span class="truncate text-xs" :class="asset.failed ? 'text-fg-2' : 'text-fg-4'" :title="asset.name">{{ uploadLabel(asset) }} · {{ asset.name }}</span>
      </div>
    </div>
  </div>
</template>
