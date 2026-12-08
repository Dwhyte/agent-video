<script setup lang="ts">
import type { DraftAsset } from "~/stores/projectDraft";
import { formatFileSize } from "~/lib/folderMedia";

/**
 * Where the video goes while a folder uploads: a strip of the files sliding left as each one
 * lands (the one on its way up sits in the middle), then "Uploading 7 of 18", a bar and
 * the file name with bytes sent.
 */
const props = defineProps<{
  /** In upload order: the reel first. */
  assets: DraftAsset[];
  current: DraftAsset | null;
  done: number;
  total: number;
  bytes: { sent: number; total: number };
  failed: number;
  /** Phone: smaller tiles on the black video box. */
  compact?: boolean;
}>();

const emit = defineEmits<{ retry: [] }>();

const tileW = computed(() => (props.compact ? 44 : 56));
const tileH = computed(() => (props.compact ? 78 : 100));
const GAP = 10;

const currentIndex = computed(() => {
  const index = props.current ? props.assets.findIndex((asset) => asset.id === props.current?.id) : -1;
  return index >= 0 ? index : Math.max(0, props.assets.length - 1);
});

// Centre the current tile under the title.
const offset = computed(() => currentIndex.value * (tileW.value + GAP) + tileW.value / 2);

const title = computed(() => {
  if (props.total === 0) {
    return "Getting your files ready";
  }

  if (props.done >= props.total) {
    return "Finishing up";
  }

  return `Uploading ${Math.min(props.done + 1, props.total)} of ${props.total}`;
});

const percent = computed(() => (props.bytes.total > 0 ? Math.min(100, (props.bytes.sent / props.bytes.total) * 100) : 0));

const detail = computed(() => {
  const size = props.bytes.total > 0 ? `${formatFileSize(props.bytes.sent)} of ${formatFileSize(props.bytes.total)}` : "";
  return [props.current?.name, size].filter(Boolean).join(" · ");
});

function isGif(asset: DraftAsset): boolean {
  return asset.name.toLowerCase().endsWith(".gif");
}

function thumb(asset: DraftAsset): string | null {
  return asset.previewUrl ?? asset.pickerUrl;
}

const icons: Record<DraftAsset["kind"], string> = {
  video: "i-lucide-film",
  image: "i-lucide-image",
  audio: "i-lucide-audio-lines",
  file: "i-lucide-file",
};
</script>

<template>
  <div class="flex w-full flex-col items-center justify-center gap-5 px-6" :class="compact ? 'gap-4' : ''" role="status" aria-live="polite">
    <div class="stage-strip relative w-full max-w-[560px]" :style="{ height: `${tileH}px` }" aria-hidden="true">
      <div
        class="stage-track absolute top-0 left-1/2 flex"
        :style="{ gap: `${GAP}px`, transform: `translateX(${-offset}px)` }"
      >
        <div
          v-for="(asset, index) in assets"
          :key="asset.id"
          class="stage-tile relative shrink-0 overflow-hidden rounded-chrome bg-subtle shadow-[inset_0_0_0_1px_var(--av-line)]"
          :class="[index < currentIndex ? 'opacity-35' : 'opacity-100', asset.failed ? 'stage-failed' : '']"
          :style="{ width: `${tileW}px`, height: `${tileH}px` }"
        >
          <img v-if="thumb(asset)" :src="thumb(asset)!" alt="" class="size-full object-cover" draggable="false" />
          <span v-else class="flex size-full items-center justify-center text-fg-4">
            <UIcon :name="icons[asset.kind]" class="size-4" />
          </span>
          <span
            v-if="isGif(asset)"
            class="absolute bottom-1 left-1 rounded-[4px] bg-black/60 px-1 text-[9px] leading-[14px] font-semibold text-white"
          >GIF</span>
          <span
            v-else-if="asset.kind === 'video' && index === 0"
            class="absolute bottom-1 left-1 rounded-[4px] bg-black/60 px-1 text-[9px] leading-[14px] font-semibold text-white"
          >REEL</span>
          <span v-if="asset.failed" class="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
            <UIcon name="i-lucide-triangle-alert" class="size-4" />
          </span>
          <span
            v-else-if="index === currentIndex && !asset.revealed"
            class="absolute inset-x-0 bottom-0 h-0.5 bg-black/30"
          >
            <span class="block h-full bg-white transition-[width] duration-300" :style="{ width: `${asset.percent}%` }" />
          </span>
        </div>
      </div>
    </div>

    <div class="flex w-full max-w-[300px] flex-col items-center gap-2.5 text-center">
      <p class="text-[15px] font-semibold text-fg" :class="compact ? 'text-white' : ''">{{ title }}</p>
      <div
        class="h-[3px] w-full overflow-hidden rounded-[2px]"
        :class="compact ? 'bg-white/20' : 'bg-line'"
        role="progressbar"
        aria-label="Upload progress"
        :aria-valuenow="Math.round(percent)"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="h-full rounded-[2px] transition-[width] duration-500" :class="compact ? 'bg-white' : 'bg-fg'" :style="{ width: `${percent}%` }" />
      </div>
      <p v-if="detail" class="max-w-full truncate text-xs" :class="compact ? 'text-white/60' : 'text-fg-4'">{{ detail }}</p>
      <button
        v-if="failed > 0"
        type="button"
        class="mt-1 flex h-7 items-center gap-1.5 rounded-chrome px-2.5 text-xs font-medium text-bad transition-colors hover:bg-raised"
        @click="emit('retry')"
      >
        <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
        {{ failed === 1 ? "1 file failed · Retry" : `${failed} files failed · Retry` }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.stage-strip {
  -webkit-mask-image: linear-gradient(to right, transparent, #000 22%, #000 78%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 22%, #000 78%, transparent);
}

.stage-track {
  transition: transform 600ms cubic-bezier(0.22, 1, 0.36, 1);
}

.stage-tile {
  transition: opacity 600ms cubic-bezier(0.22, 1, 0.36, 1);
}

@media (prefers-reduced-motion: reduce) {
  .stage-track,
  .stage-tile {
    transition: none;
  }
}
</style>
