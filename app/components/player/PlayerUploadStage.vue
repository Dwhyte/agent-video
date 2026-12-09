<script setup lang="ts">
import FadeArc from "~/components/FadeArc.vue";
import { formatFileSize } from "~/lib/folderMedia";
import type { DraftAsset } from "~/stores/projectDraft";

/**
 * Where the video goes while a folder uploads.
 *
 * Until the first thumbnails have actually loaded (and the reel is picked), the app spinner holds
 * the spot, so the strip never shows empty cards. Then the strip fades in and loops: newest-first,
 * the highlighted tile holds the middle with a ring, tiles to its right are bright, tiles to its
 * left faint, and the row eases one tile to the right every step. Three copies of the row let it
 * wrap seamlessly: after one lap it jumps back a copy with no transition, onto an identical frame.
 * The strip is pacing only; the title, bar and bytes under it are the real numbers.
 *
 * Once only stragglers are left (everything else landed, or the rest are just being confirmed),
 * the loop stops on the unfinished file, the tiles show their real state, and the line under the
 * bar names it: "Finishing …", or "… didn't finish" with Retry and Skip.
 */
const props = defineProps<{
  /** In upload order: the reel first. */
  assets: DraftAsset[];
  current: DraftAsset | null;
  done: number;
  total: number;
  bytes: { sent: number; total: number };
  /** The run is over and what's left can be retried or skipped. */
  retryReady: boolean;
  /** The file being retried right now. */
  retrying: string | null;
  /** Files that can't be skipped (the only video). */
  locked: string[];
  /** Files still being read and the reel picked: keep the spinner up. */
  preparing?: boolean;
  /** Phone: smaller tiles on the black video box. */
  compact?: boolean;
}>();

const emit = defineEmits<{
  /** One file, or null for every one that didn't finish. */
  retry: [assetId: string | null];
  skip: [assetId: string];
  /** Several didn't finish: open the Assets tab to see which. */
  files: [];
}>();

const tileW = computed(() => (props.compact ? 44 : 56));
const tileH = computed(() => (props.compact ? 78 : 100));
const GAP = 10;
const STEP_MS = 1100;
const SLIDE_MS = 600;

// Newest-first: files ahead come in from the left, passed ones leave to the right.
const row = computed(() => [...props.assets].reverse());
const count = computed(() => row.value.length);
const loops = computed(() => count.value > 1);
const strip = computed(() => {
  const copies = loops.value ? [0, 1, 2] : [0];
  return copies.flatMap((copy) => row.value.map((asset) => ({ key: `${copy}:${asset.id}`, asset })));
});

// ---- The loop --------------------------------------------------------------------------------
/** Index into `strip` of the highlighted tile. Starts on the reel at the end of the middle copy. */
const pos = ref(0);
const snapping = ref(false);
const home = computed(() => (loops.value ? 2 * count.value - 1 : 0));
let stepTimer: ReturnType<typeof setInterval> | undefined;
let snapTimer: ReturnType<typeof setTimeout> | undefined;

watch(home, (value) => (pos.value = value), { immediate: true });

function step(): void {
  if (!loops.value || !ready.value || parked.value) {
    return;
  }

  pos.value -= 1;

  // One lap done: the same frame sits a copy further right. Jump there once the slide finishes.
  if (pos.value <= count.value - 1) {
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => {
      snapping.value = true;
      pos.value += count.value;
      requestAnimationFrame(() => requestAnimationFrame(() => (snapping.value = false)));
    }, SLIDE_MS + 20);
  }
}

onMounted(() => {
  stepTimer = setInterval(step, STEP_MS);
});
onBeforeUnmount(() => {
  clearInterval(stepTimer);
  clearTimeout(snapTimer);
});

const offset = computed(() => pos.value * (tileW.value + GAP) + tileW.value / 2);

function stateOf(index: number, asset: DraftAsset): "done" | "current" | "waiting" | "failed" | "stuck" {
  if (parked.value) {
    // Stopped on what's left: every tile says what really happened to it.
    if (asset.id === focus.value?.id) return asset.failed ? "stuck" : "current";
    if (asset.failed) return "failed";
    return asset.revealed ? "done" : "waiting";
  }

  if (asset.failed) return "failed";
  if (index === pos.value) return "current";
  return index > pos.value ? "done" : "waiting";
}

// ---- Thumbnails --------------------------------------------------------------------------------
const loaded = ref(new Set<string>());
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
    const src = asset.thumbUrl ?? asset.previewUrl ?? asset.pickerUrl;
    return src ? { kind: "img", src } : null;
  }

  return null;
}

function markLoaded(id: string): void {
  if (!loaded.value.has(id)) {
    loaded.value = new Set([...loaded.value, id]);
  }
}

function markBroken(id: string): void {
  broken.value = new Set([...broken.value, id]);
}

/** Nothing to wait for: shown, failed to decode, or a kind with no picture. */
function settled(asset: DraftAsset): boolean {
  return loaded.value.has(asset.id) || broken.value.has(asset.id) || (asset.kind !== "image" && asset.kind !== "video");
}

// The strip shows once the first few in upload order (the ones on screen first) have pictures,
// or after a few seconds regardless, so a slow decode never blocks it.
const GIVE_UP_MS = 6000;
const waitedOut = ref(false);
let giveUp: ReturnType<typeof setTimeout> | undefined;
onMounted(() => (giveUp = setTimeout(() => (waitedOut.value = true), GIVE_UP_MS)));
onBeforeUnmount(() => clearTimeout(giveUp));

const ready = computed(() => {
  if (props.preparing || props.assets.length === 0) {
    return false;
  }

  return waitedOut.value || props.assets.slice(0, 6).every(settled);
});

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

// ---- Stragglers --------------------------------------------------------------------------------
const unfinished = computed(() => props.assets.filter((asset) => !asset.revealed));
const stuck = computed(() => unfinished.value.filter((asset) => asset.failed));

/** Nothing left but files that are stuck or just being confirmed: stop looping and show them. */
const parked = computed(
  () =>
    ready.value &&
    unfinished.value.length > 0 &&
    (props.retryReady || unfinished.value.every((asset) => asset.failed || asset.finishing)),
);

const focus = computed<DraftAsset | null>(() => {
  if (!parked.value) return null;
  const retrying = props.retrying ? unfinished.value.find((asset) => asset.id === props.retrying) : undefined;
  return retrying ?? stuck.value[0] ?? unfinished.value[0] ?? null;
});

// Slide to the file in the middle copy and hold it there.
watch(
  () => focus.value?.id ?? null,
  (id) => {
    if (!id) return;
    const index = row.value.findIndex((asset) => asset.id === id);
    if (index < 0) return;
    clearTimeout(snapTimer);
    pos.value = (loops.value ? count.value : 0) + index;
  },
);

/** What the line under the bar says about the file it stopped on. */
const focusState = computed<"stuck" | "several" | "finishing" | "retrying" | null>(() => {
  const asset = focus.value;
  if (!asset) return null;
  if (asset.failed) return stuck.value.length > 1 ? "several" : "stuck";
  if (asset.id === props.retrying) return "retrying";
  return "finishing";
});

const canAct = computed(() => props.retryReady && props.retrying === null);
const canSkip = computed(() => Boolean(focus.value && !props.locked.includes(focus.value.id)));

// ---- Real numbers ------------------------------------------------------------------------------
const percent = computed(() => (props.bytes.total > 0 ? Math.min(100, (props.bytes.sent / props.bytes.total) * 100) : 0));

// The real count, from the first moment: only the strip waits on the spinner.
const title = computed(() => {
  if (props.total > 0 && props.done >= props.total) return "Finishing up";
  if (focusState.value === "stuck" || focusState.value === "several") return `${props.done} of ${props.total} uploaded`;
  return `Uploading ${props.done} of ${props.total}`;
});

/** "Edits_Uncomfortable_truth_20260914_110009.MOV" → "Edits_Uncomfor…110009.MOV": the end and extension stay. */
function shortName(name: string, max = 26): string {
  if (name.length <= max) {
    return name;
  }

  const dot = name.lastIndexOf(".");
  const tail = Math.max(dot > 0 ? name.length - dot + 6 : 8, 10);
  const head = max - tail - 1;

  return `${name.slice(0, head)}…${name.slice(-tail)}`;
}

// The name follows the highlighted tile as the strip loops; the bytes are the whole folder's.
const shownName = computed(() => {
  const asset = focus.value ?? (ready.value ? strip.value[pos.value]?.asset : props.current);

  if (!asset) {
    return "";
  }

  switch (focusState.value) {
    case "several":
      return `${stuck.value.length} files didn't finish`;
    case "stuck":
      return `${shortName(asset.name, 22)} didn't finish`;
    case "finishing":
      return `Finishing ${shortName(asset.name, 22)}`;
    case "retrying":
      return `Retrying ${shortName(asset.name, 22)}`;
    default:
      return shortName(asset.name);
  }
});
/** The full name, for hover. */
const fullName = computed(() => focus.value?.name ?? (ready.value ? strip.value[pos.value]?.asset.name : props.current?.name) ?? "");
const size = computed(() => (props.bytes.total > 0 ? `${formatFileSize(props.bytes.sent)} of ${formatFileSize(props.bytes.total)}` : ""));
</script>

<template>
  <div class="flex w-full flex-col items-center justify-center px-6" :class="compact ? 'gap-4' : 'gap-[22px]'" role="status" aria-live="polite">
    <div class="relative w-full max-w-[560px]" :style="{ height: `${tileH + 12}px` }">
      <!-- Until the first pictures are in: the app spinner, not empty cards. -->
      <Transition name="stage-fade">
        <span v-if="!ready" class="absolute inset-0 flex items-center justify-center" :class="compact ? 'text-white' : 'text-fg'">
          <FadeArc class="size-9" />
        </span>
      </Transition>

      <div class="stage-strip absolute inset-0 transition-opacity duration-500" :class="ready ? 'opacity-100' : 'opacity-0'" aria-hidden="true">
        <div
          class="stage-track absolute top-1.5 left-1/2 flex items-center"
          :class="{ 'no-slide': snapping }"
          :style="{ gap: `${GAP}px`, transform: `translateX(${-offset}px)` }"
        >
          <div
            v-for="(tile, index) in strip"
            :key="tile.key"
            class="stage-tile relative shrink-0 overflow-hidden rounded-chrome bg-subtle"
            :class="[`is-${stateOf(index, tile.asset)}`, { 'no-slide': snapping }]"
            :style="{ width: `${tileW}px`, height: `${tileH}px` }"
          >
            <template v-if="thumb(tile.asset)">
              <video
                v-if="thumb(tile.asset)!.kind === 'video'"
                :src="thumb(tile.asset)!.src"
                muted
                playsinline
                preload="metadata"
                class="stage-pic size-full object-cover"
                :class="{ 'is-in': loaded.has(tile.asset.id) }"
                @loadeddata="markLoaded(tile.asset.id)"
                @error="markBroken(tile.asset.id)"
              />
              <img
                v-else
                :src="thumb(tile.asset)!.src"
                alt=""
                decoding="async"
                class="stage-pic size-full object-cover"
                :class="{ 'is-in': loaded.has(tile.asset.id) }"
                draggable="false"
                @load="markLoaded(tile.asset.id)"
                @error="markBroken(tile.asset.id)"
              />
            </template>
            <span v-else class="flex size-full items-center justify-center text-fg-4">
              <UIcon :name="icons[tile.asset.kind]" class="size-4" />
            </span>
            <span
              v-if="tag(tile.asset)"
              class="absolute bottom-1 left-1 rounded-[4px] bg-black/70 px-1 text-[9.5px] leading-[14px] font-bold text-white"
            >{{ tag(tile.asset) }}</span>
            <span v-if="tile.asset.failed" class="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
              <UIcon name="i-lucide-triangle-alert" class="size-4" />
            </span>
            <span
              v-else-if="parked && tile.asset.id === focus?.id"
              class="absolute inset-0 flex items-center justify-center bg-black/35 text-white"
            >
              <UIcon name="i-lucide-loader-circle" class="size-4 motion-safe:animate-spin" />
            </span>
          </div>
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
      <p v-if="shownName || size" class="flex max-w-full items-baseline text-xs tabular-nums" :class="compact ? 'text-white/60' : 'text-fg-4'">
        <Transition name="stage-name" mode="out-in">
          <span :key="shownName" class="min-w-0 truncate" :class="focusState === 'stuck' || focusState === 'several' ? (compact ? 'text-white' : 'text-fg-2') : ''" :title="fullName">{{ shownName }}</span>
        </Transition>
        <span v-if="shownName && size" class="shrink-0 px-1">·</span>
        <span class="shrink-0 whitespace-nowrap">{{ size }}</span>
      </p>
      <div v-if="focusState === 'stuck' || focusState === 'several'" class="mt-1.5 flex items-center justify-center gap-2">
        <button
          type="button"
          class="stage-act is-main"
          :class="compact ? 'is-compact' : ''"
          :disabled="!canAct"
          @click="emit('retry', focusState === 'several' ? null : focus!.id)"
        >
          <UIcon name="i-lucide-rotate-ccw" class="size-3.5" />
          {{ focusState === "several" ? "Retry all" : "Retry" }}
        </button>
        <button
          v-if="focusState === 'several'"
          type="button"
          class="stage-act"
          :class="compact ? 'is-compact' : ''"
          @click="emit('files')"
        >
          See files
        </button>
        <button
          v-else-if="canSkip"
          type="button"
          class="stage-act"
          :class="compact ? 'is-compact' : ''"
          :disabled="!canAct"
          @click="emit('skip', focus!.id)"
        >
          Skip
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Retry / Skip under the bar. On the phone's black box they're white and full touch height. */
.stage-act {
  display: inline-flex;
  height: 32px;
  align-items: center;
  gap: 6px;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--av-fg-2);
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.stage-act:hover:not(:disabled) {
  background: var(--av-raised);
  color: var(--av-fg);
}

.stage-act.is-main {
  background: var(--av-fg);
  color: var(--av-page);
}

.stage-act.is-main:hover:not(:disabled) {
  background: var(--av-fg);
  color: var(--av-page);
  opacity: 0.88;
}

.stage-act:disabled {
  cursor: wait;
  opacity: 0.5;
}

.stage-act.is-compact {
  height: 40px;
  padding: 0 16px;
  border-radius: 12px;
  font-size: 14px;
  color: rgb(255 255 255 / 0.75);
}

.stage-act.is-compact:hover:not(:disabled) {
  background: rgb(255 255 255 / 0.12);
  color: #fff;
}

.stage-act.is-compact.is-main {
  background: #fff;
  color: #000;
}

.stage-strip {
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to right, transparent, #000 18%, #000 82%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 18%, #000 82%, transparent);
}

.stage-track {
  transition: transform 600ms cubic-bezier(0.2, 0.7, 0.2, 1);
}

/* The wrap jump: same frame, so no transition. */
.stage-track.no-slide,
.stage-tile.no-slide {
  transition: none;
}

/* Each picture fades in as it decodes, over the card colour. */
.stage-pic {
  opacity: 0;
  transition: opacity 300ms ease;
}

.stage-pic.is-in {
  opacity: 1;
}

/* The name swaps as the strip moves on. */
.stage-name-enter-active,
.stage-name-leave-active {
  transition: opacity 180ms ease;
}

.stage-name-enter-from,
.stage-name-leave-to {
  opacity: 0;
}

.stage-fade-leave-active {
  transition: opacity 300ms ease;
}

.stage-fade-leave-to {
  opacity: 0;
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

/* Stopped on a file that didn't finish: full strength, warning ring. */
.stage-tile.is-stuck {
  opacity: 1;
  box-shadow: 0 0 0 2px var(--av-warn-fill);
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
