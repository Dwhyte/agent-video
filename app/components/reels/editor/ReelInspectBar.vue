<script setup lang="ts">
import { formatTimestamp } from "~/lib/mediaUpload";

type InspectView = "root" | "style" | "place" | "size" | "colour";
type InspectScope = "all" | "this";
type Placement = "top" | "middle" | "lower-third";
type StyleFilter = "all" | "monoline" | "multiline";

const props = defineProps<{
  running: boolean;
  currentTime?: number;
}>();

const CAPTION_COUNT = 10;

const view = ref<InspectView>("root");
const scope = ref<InspectScope>("this");
const styleFilter = ref<StyleFilter>("all");
const sizePx = ref(25);
const colour = ref("white");
const placement = ref<Placement>("lower-third");
const styleId = ref("clean");

const contentRef = ref<HTMLElement | null>(null);
const pillWidth = ref<number | null>(null);

const captionTimeLabel = computed(() =>
  formatTimestamp(props.currentTime ?? 10),
);

const stylePresets = [
  { id: "clean", label: "Clean", filter: "monoline" as const, previewClass: "font-bold text-white" },
  { id: "outline", label: "Outline", filter: "monoline" as const, previewClass: "font-bold text-white [text-shadow:0_0_1px_white,0_0_1px_white]" },
  { id: "karaoke", label: "Karaoke", filter: "multiline" as const, previewClass: "font-bold text-white/50" },
  { id: "chip", label: "Chip", filter: "monoline" as const, previewClass: "rounded bg-white/20 px-1 text-[10px] font-bold text-white" },
  { id: "block", label: "Block", filter: "monoline" as const, previewClass: "bg-black px-1 text-[10px] font-bold text-white" },
  { id: "highlight", label: "Highlight", filter: "monoline" as const, previewClass: "bg-white px-1 text-[10px] font-bold text-black" },
  { id: "editorial", label: "Editorial", filter: "monoline" as const, previewClass: "font-serif italic text-white" },
  { id: "typewriter", label: "Typewriter", filter: "monoline" as const, previewClass: "font-mono text-white" },
];

const colourSwatches = [
  { id: "white", class: "bg-white" },
  { id: "ink", class: "bg-neutral-800 ring-1 ring-white/30" },
  { id: "purple", class: "bg-violet-500" },
  { id: "gold", class: "bg-amber-400" },
  { id: "green", class: "bg-emerald-500" },
];

const filteredStyles = computed(() =>
  stylePresets.filter(
    (preset) =>
      styleFilter.value === "all" || preset.filter === styleFilter.value,
  ),
);

const rootActions = [
  { id: "edit", label: "Edit words", icon: "lucide:pencil", view: null },
  { id: "style", label: "Style", icon: "lucide:a-large-small", view: "style" as const },
  { id: "colour", label: "Colour", icon: "lucide:droplet", view: "colour" as const },
  { id: "size", label: "Size", icon: "lucide:move-diagonal-2", view: "size" as const },
  { id: "place", label: "Place", icon: "lucide:align-center", view: "place" as const },
  { id: "duplicate", label: "Duplicate", icon: "lucide:copy", view: null },
  { id: "delete", label: "Delete", icon: "lucide:trash-2", view: null },
];

function goBack(): void {
  view.value = "root";
}

function openView(next: InspectView): void {
  view.value = next;
}

function onRootAction(action: (typeof rootActions)[number]): void {
  if (action.view) {
    openView(action.view);
  }
}

const MIN_PILL_WIDTH = 672;

function measurePill(): void {
  if (view.value === "root") {
    pillWidth.value = MIN_PILL_WIDTH;
    return;
  }

  const content = contentRef.value;

  if (!content) {
    return;
  }

  const panel = content.querySelector<HTMLElement>(
    `[data-inspect-panel="${view.value}"]`,
  );

  const target = panel ?? content;
  const nextWidth = Math.ceil(target.scrollWidth);

  if (nextWidth > 0) {
    pillWidth.value = Math.max(nextWidth, MIN_PILL_WIDTH);
  }
}

let resizeObserver: ResizeObserver | null = null;

watch(
  [view, styleFilter, scope],
  async () => {
    await nextTick();
    requestAnimationFrame(() => {
      measurePill();
    });
  },
);

onMounted(() => {
  requestAnimationFrame(() => {
    measurePill();
  });
  resizeObserver = new ResizeObserver(() => {
    measurePill();
  });

  if (contentRef.value) {
    resizeObserver.observe(contentRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});
</script>

<template>
  <nav
    v-if="!running"
    class="reel-inspect-bar mt-5 flex w-full max-w-full shrink-0 justify-center px-2"
    aria-label="Caption inspector"
  >
    <div
      data-floating-container-inner
      class="bottom-nav-pill relative h-[4.5rem] w-max min-w-[min(42rem,100%)] max-w-full overflow-hidden rounded-[18px] bg-shell-ink px-1 shadow-[0_12px_30px_rgba(10,10,11,0.45)] transition-[width] duration-200 ease-out"
      :style="pillWidth !== null ? { width: `${pillWidth}px` } : undefined"
    >
      <div
        ref="contentRef"
        class="reel-inspect-bar__content h-full w-full"
      >
        <Transition name="inspect-view">
          <!-- Root -->
          <div
            v-if="view === 'root'"
            key="root"
            data-inspect-panel="root"
            class="flex h-full w-full items-center gap-3 px-3"
          >
            <div class="flex shrink-0 items-center gap-2.5 pr-2">
              <span
                class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/15 text-base font-bold text-white"
                aria-hidden="true"
              >
                T
              </span>
              <div class="shrink-0">
                <p class="text-sm font-medium text-white">
                  Caption · {{ captionTimeLabel }}
                </p>
                <p class="text-[11px] text-white/50">
                  Output words · editable
                </p>
              </div>
            </div>

            <div class="h-8 w-px shrink-0 bg-white/15" aria-hidden="true" />

            <div class="flex min-w-0 flex-1 items-center justify-evenly gap-0.5">
              <button
                v-for="action in rootActions"
                :key="action.id"
                type="button"
                class="reel-inspect-action flex flex-col items-center gap-1 rounded-lg px-2.5 py-1 text-white transition-colors hover:bg-white/10"
                :aria-label="action.label"
                @click="onRootAction(action)"
              >
                <v-icon :icon="action.icon" size="18" color="white" />
                <span class="text-[11px] leading-none whitespace-nowrap text-white">{{
                  action.label
                }}</span>
              </button>
            </div>
          </div>

          <!-- Style -->
          <div
            v-else-if="view === 'style'"
            key="style"
            data-inspect-panel="style"
            class="flex h-full w-max items-center gap-2 px-2"
          >
            <v-btn
              icon="lucide:chevron-left"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              color="white"
              aria-label="Back"
              @click="goBack"
            />

            <span class="text-sm text-white/60">Caption style</span>
            <div class="h-8 w-px shrink-0 bg-white/15" aria-hidden="true" />

            <v-btn-toggle
              v-model="scope"
              mandatory
              density="compact"
              rounded="lg"
              class="reel-inspect-toggle shrink-0"
            >
              <v-btn value="all" size="small" class="text-none text-[11px]">
                All {{ CAPTION_COUNT }}
              </v-btn>
              <v-btn value="this" size="small" class="text-none text-[11px]">
                This one
              </v-btn>
            </v-btn-toggle>

            <v-btn-toggle
              v-model="styleFilter"
              mandatory
              density="compact"
              rounded="lg"
              class="reel-inspect-toggle shrink-0"
            >
              <v-btn value="all" size="small" class="text-none text-[11px]">
                All
              </v-btn>
              <v-btn value="monoline" size="small" class="text-none text-[11px]">
                Monoline
              </v-btn>
              <v-btn value="multiline" size="small" class="text-none text-[11px]">
                Multiline
              </v-btn>
            </v-btn-toggle>

            <div class="flex items-center gap-1.5">
              <button
                v-for="preset in filteredStyles"
                :key="preset.id"
                type="button"
                class="reel-inspect-style-card flex h-12 w-[4.5rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg border transition-colors"
                :class="
                  styleId === preset.id
                    ? 'border-white bg-white/10'
                    : 'border-white/15 bg-white/5 hover:bg-white/10'
                "
                :aria-label="preset.label"
                :aria-pressed="styleId === preset.id"
                @click="styleId = preset.id"
              >
                <span
                  class="text-xs leading-none"
                  :class="preset.previewClass"
                >
                  Aa
                </span>
                <span class="text-[9px] text-white/50">{{ preset.label }}</span>
              </button>
            </div>
          </div>

          <!-- Place -->
          <div
            v-else-if="view === 'place'"
            key="place"
            data-inspect-panel="place"
            class="flex h-full w-max items-center gap-2 px-2"
          >
            <v-btn
              icon="lucide:chevron-left"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              color="white"
              aria-label="Back"
              @click="goBack"
            />

            <span class="text-sm text-white/60">Placement</span>
            <div class="h-8 w-px shrink-0 bg-white/15" aria-hidden="true" />

            <v-btn-toggle
              v-model="placement"
              mandatory
              density="compact"
              rounded="lg"
              class="reel-inspect-toggle shrink-0"
            >
              <v-btn value="top" size="small" class="text-none text-[11px]">
                Top
              </v-btn>
              <v-btn value="middle" size="small" class="text-none text-[11px]">
                Middle
              </v-btn>
              <v-btn
                value="lower-third"
                size="small"
                class="text-none text-[11px]"
              >
                Lower third
              </v-btn>
            </v-btn-toggle>

            <span class="text-[11px] whitespace-nowrap text-white/40">
              This one only — placement is per caption.
            </span>
          </div>

          <!-- Size -->
          <div
            v-else-if="view === 'size'"
            key="size"
            data-inspect-panel="size"
            class="flex h-full w-max items-center gap-2 px-2"
          >
            <v-btn
              icon="lucide:chevron-left"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              color="white"
              aria-label="Back"
              @click="goBack"
            />

            <span class="text-sm text-white/60">Caption size</span>
            <div class="h-8 w-px shrink-0 bg-white/15" aria-hidden="true" />

            <v-btn-toggle
              v-model="scope"
              mandatory
              density="compact"
              rounded="lg"
              class="reel-inspect-toggle shrink-0"
            >
              <v-btn value="all" size="small" class="text-none text-[11px]">
                All {{ CAPTION_COUNT }}
              </v-btn>
              <v-btn value="this" size="small" class="text-none text-[11px]">
                This one
              </v-btn>
            </v-btn-toggle>

            <div class="flex w-36 items-center gap-2">
              <v-slider
                v-model="sizePx"
                :min="12"
                :max="48"
                :step="1"
                hide-details
                color="white"
                track-color="rgba(255,255,255,0.2)"
                thumb-color="white"
                class="reel-inspect-slider min-w-0 grow"
              />
              <span class="shrink-0 text-sm tabular-nums text-white">
                {{ sizePx }}px
              </span>
            </div>

            <span
              v-if="scope === 'all'"
              class="text-[11px] whitespace-nowrap text-white/40"
            >
              Reel-level. Every caption follows.
            </span>
          </div>

          <!-- Colour -->
          <div
            v-else-if="view === 'colour'"
            key="colour"
            data-inspect-panel="colour"
            class="flex h-full w-max items-center gap-2 px-2"
          >
            <v-btn
              icon="lucide:chevron-left"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              color="white"
              aria-label="Back"
              @click="goBack"
            />

            <span class="text-sm text-white/60">Colour</span>
            <div class="h-8 w-px shrink-0 bg-white/15" aria-hidden="true" />

            <v-btn-toggle
              v-model="scope"
              mandatory
              density="compact"
              rounded="lg"
              class="reel-inspect-toggle shrink-0"
            >
              <v-btn value="all" size="small" class="text-none text-[11px]">
                All {{ CAPTION_COUNT }}
              </v-btn>
              <v-btn value="this" size="small" class="text-none text-[11px]">
                This one
              </v-btn>
            </v-btn-toggle>

            <div class="flex items-center gap-1.5">
              <button
                v-for="swatch in colourSwatches"
                :key="swatch.id"
                type="button"
                class="size-6 shrink-0 rounded-full transition-transform hover:scale-110"
                :class="[
                  swatch.class,
                  colour === swatch.id
                    ? 'ring-2 ring-white ring-offset-1 ring-offset-shell-ink'
                    : '',
                ]"
                :aria-label="swatch.id"
                :aria-pressed="colour === swatch.id"
                @click="colour = swatch.id"
              />
            </div>

            <span
              v-if="scope === 'all'"
              class="text-[11px] whitespace-nowrap text-white/40"
            >
              Reel-level. Every caption follows.
            </span>
          </div>
        </Transition>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav-action.v-btn {
  width: 40px;
  height: 40px;
  color: white;
}

.bottom-nav-action :deep(.v-icon) {
  font-size: 20px;
  color: white;
}

.reel-inspect-action :deep(.v-icon) {
  color: white !important;
  opacity: 1;
}

.reel-inspect-bar__content {
  position: relative;
}

.inspect-view-enter-active,
.inspect-view-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.inspect-view-enter-from {
  opacity: 0;
  transform: translateX(8px);
}

.inspect-view-leave-to {
  opacity: 0;
  transform: translateX(-8px);
}

.inspect-view-leave-active {
  position: absolute;
  inset: 0;
}

:deep(.reel-inspect-toggle) {
  background: rgba(255, 255, 255, 0.08);
}

:deep(.reel-inspect-toggle .v-btn) {
  color: rgba(255, 255, 255, 0.55);
}

:deep(.reel-inspect-toggle .v-btn--active) {
  background: rgba(255, 255, 255, 0.18) !important;
  color: white !important;
}

:deep(.reel-inspect-slider .v-slider-track__fill) {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .bottom-nav-pill,
  .inspect-view-enter-active,
  .inspect-view-leave-active {
    transition: none;
  }
}
</style>
