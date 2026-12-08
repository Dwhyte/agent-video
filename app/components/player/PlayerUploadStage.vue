<script setup lang="ts">
import type { DraftAsset } from "~/stores/projectDraft";
import { formatFileSize } from "~/lib/folderMedia";

/**
 * Where the video goes while a folder uploads. The strip runs newest-first: files ahead sit faint
 * on the left, the highlighted one holds the middle with a ring, and each one passed brightens and
 * slides off to the right as the row eases along. The sweep runs on its own clock from the start
 * (and jumps ahead whenever real progress is further), so it never looks frozen while the first
 * bytes are on their way. Title, bar and bytes are always the real numbers.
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

// ---- The sweep --------------------------------------------------------------------------------
const STEP_MS = 900;
const tick = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  timer = setInterval(() => {
    if (tick.value < props.assets.length - 1) {
      tick.value += 1;
    }
  }, STEP_MS);
});
onBeforeUnmount(() => clearInterval(timer));

const percent = computed(() => (props.bytes.total > 0 ? Math.min(100, (props.bytes.sent / props.bytes.total) * 100) : 0));

/** Position in upload order (0 = reel) the highlight sits on: clock, files landed or bytes sent, whichever is furthest. */
const cursor = computed(() => {
  const last = Math.max(0, props.assets.length - 1);
  const real = props.current ? props.assets.findIndex((asset) => asset.id === props.current?.id) : last;
  const byBytes = Math.floor((percent.value / 100) * props.assets.length);

  return Math.min(last, Math.max(tick.value, real, byBytes));
});

// Newest-first, so files ahead come in from the left and passed ones leave to the right.
const tiles = computed(() => [...props.assets].reverse());
const tileIndex = computed(() => tiles.value.length - 1 - cursor.value);

// Keep the highlighted tile centred under the title.
const offset = computed(() => tileIndex.value * (tileW.value + GAP) + tileW.value / 2);

type TileState = "done" | "current" | "waiting" | "failed";

function stateOf(asset: DraftAsset, index: number): TileState {
  if (asset.failed) return "failed";
  const order = tiles.value.length - 1 - index;
  if (order === cursor.value) return "current";
  return asset.revealed || order < cursor.value ? "done" : "waiting";
}

const title = computed(() => (props.total > 0 && props.done >= props.total ? "Finishing up" : `Uploading ${props.done} of ${props.total}`));

const detail = computed(() => {
  const size = props.bytes.total > 0 ? `${formatFileSize(props.bytes.sent)} of ${formatFileSize(props.bytes.total)}` : "";
  return [props.current?.name, size].filter(Boolean).join(" · ");
});

// ---- Thumbnails: images and video posters, or the video file itself for its first frame -------
const broken = ref(new Set<string>());

function thumb(asset: DraftAsset): { kind: "img" | "video"; src: string } | null {
  if (broken.value.has(asset.id)) {
    return null;
  }

  if (asset.kind === "video") {
    if (asset.pickerUrl) return { kind: "img", src: asset.pickerUrl };
    // #t nudges past a black first frame.
    return asset.thumbUrl ? { kind: "video", src: `${asset.thumbUrl}#t=0.1` } : null;
  }

  if (asset.kind === "image") {
    const src = asset.previewUrl ?? asset.pickerUrl;
    return src ? { kind: "img", src } : null;
  }

  return null;
}

function markBroken(id: string): void {
  broken.value = new Set([...broken.value, id]);
}

function tag(asset: DraftAsset): string | null {
  if (asset.name.toLowerCase().endsWith(".gif")) return "GIF";
  return asset.kind === "video" ? "VIDEO" : null;
}

const icons: Record<DraftAsset["kind"], string> = {
  video: "i-lucide-film",
  image: "i-lucide-image",
  audio: "i-lucide-audio-lines",
  file: "i-lucide-file",
};
</script>

<template>
  <div class="flex w-full flex-col items-center justify-center px-6" :class="compact ? 'gap-4' : 'gap-[22px]'" role="status" aria-live="polite">
    <div class="stage-strip relative w-full max-w-[560px]" :style="{ height: `${tileH + 12}px` }" aria-hidden="true">
      <div
        class="stage-track absolute top-1.5 left-1/2 flex items-center"
        :style="{ gap: `${GAP}px`, transform: `translateX(${-offset}px)` }"
      >
        <div
          v-for="(asset, index) in tiles"
          :key="asset.id"
          class="stage-tile relative shrink-0 overflow-hidden rounded-chrome bg-subtle"
          :class="`is-${stateOf(asset, index)}`"
          :style="{ width: `${tileW}px`, height: `${tileH}px` }"
        >
          <template v-if="thumb(asset)">
            <video
              v-if="thumb(asset)!.kind === 'video'"
              :src="thumb(asset)!.src"
              muted
              playsinline
              preload="metadata"
              class="size-full object-cover"
              @error="markBroken(asset.id)"
            />
            <img v-else :src="thumb(asset)!.src" alt="" class="size-full object-cover" draggable="false" @error="markBroken(asset.id)" />
          </template>
          <span v-else class="flex size-full items-center justify-center text-fg-4">
            <UIcon :name="icons[asset.kind]" class="size-4" />
          </span>
          <span
            v-if="tag(asset)"
            class="absolute bottom-1 left-1 rounded-[4px] bg-black/70 px-1 text-[9.5px] leading-[14px] font-bold text-white"
          >{{ tag(asset) }}</span>
          <span v-if="asset.failed" class="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
            <UIcon name="i-lucide-triangle-alert" class="size-4" />
          </span>
        </div>
      </div>
    </div>

    <div class="flex w-full max-w-[300px] flex-col items-center gap-2 text-center">
      <p class="text-[15px] font-semibold tabular-nums" :class="compact ? 'text-white' : 'text-fg'">{{ title }}</p>
      <div
        class="h-[3px] w-full overflow-hidden rounded-[2px]"
        :class="compact ? 'bg-white/20' : 'bg-line'"
        role="progressbar"
        aria-label="Upload progress"
        :aria-valuenow="Math.round(percent)"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div v-if="bytes.sent === 0" class="stage-wait h-full w-1/4 rounded-[2px]" :class="compact ? 'bg-white/60' : 'bg-fg-3'" />
        <div v-else class="h-full rounded-[2px] transition-[width] duration-200" :class="compact ? 'bg-white' : 'bg-fg'" :style="{ width: `${percent}%` }" />
      </div>
      <p v-if="detail" class="max-w-full truncate text-xs tabular-nums" :class="compact ? 'text-white/60' : 'text-fg-4'">{{ detail }}</p>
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
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to right, transparent, #000 18%, #000 82%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 18%, #000 82%, transparent);
}

.stage-track {
  transition: transform 600ms cubic-bezier(0.2, 0.7, 0.2, 1);
}

.stage-tile {
  transition:
    opacity 500ms ease,
    transform 500ms ease,
    box-shadow 500ms ease;
}

/* Landed: full strength. On its way up: half, with a ring. Waiting: barely there. */
.stage-tile.is-done,
.stage-tile.is-failed {
  opacity: 1;
}

.stage-tile.is-current {
  opacity: 0.45;
  box-shadow: 0 0 0 1.5px var(--av-fg);
}

.stage-tile.is-waiting {
  opacity: 0.08;
  transform: scale(0.92);
}

/* The highlighted tile breathes, so a long file still reads as moving. */
.stage-tile.is-current {
  animation: stage-breathe 1.6s ease-in-out infinite;
}

@keyframes stage-breathe {
  50% {
    opacity: 0.7;
  }
}

/* Before the first bytes are counted: a short bar sliding across instead of a stuck 0%. */
.stage-wait {
  animation: stage-wait 1.4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

@keyframes stage-wait {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(400%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage-track,
  .stage-tile {
    transition: none;
  }

  .stage-tile.is-current,
  .stage-wait {
    animation: none;
  }
}
</style>
