<script setup lang="ts">
/**
 * Where the thread lives. Desktop: the right-hand column. Phone: a Nuxt UI Drawer (Vaul) that
 * never closes and snaps between a one-line peek and "up" (everything under the player).
 *
 * Vaul snaps by translating a full-height drawer down by `innerHeight - snap`, so only its top
 * `snap` px are on screen. The tray and composer don't live in the drawer: they're a fixed bar
 * above it at the bottom of the screen, so the drawer slides up and down behind them and the
 * field never moves. The drawer's column is always the "up" height; at the peek snap only its
 * top (handle + peek row) shows above the bar.
 */
const props = defineProps<{
  desktop: boolean;
  /** Screen height left for the sheet when it is up (under header + player). */
  upHeight: number;
  /** Desktop: the tray and composer only show on the Notes tab. */
  showBottom?: boolean;
  /** Desktop: the panel slides shut (› in its tab bar) instead of unmounting. */
  hidden?: boolean;
}>();

const down = defineModel<boolean>("down", { default: false });
const emit = defineEmits<{ height: [px: number] }>();

const HANDLE_PX = 22;
const PEEK_ROW_PX = 56;

const bottom = ref<HTMLElement | null>(null);
const bottomHeight = ref(84);
let observer: ResizeObserver | null = null;

watch(bottom, (el) => {
  observer?.disconnect();

  if (!el) {
    return;
  }

  observer = new ResizeObserver(() => {
    bottomHeight.value = el.offsetHeight;
  });
  observer.observe(el);
  bottomHeight.value = el.offsetHeight;
});
onBeforeUnmount(() => observer?.disconnect());

// iOS: keep the bar on top of the keyboard. The visual viewport shrinks; the layout one doesn't.
const keyboardInset = ref(0);

function syncViewport(): void {
  const viewport = window.visualViewport;
  keyboardInset.value = viewport ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)) : 0;
}

onMounted(() => {
  window.visualViewport?.addEventListener("resize", syncViewport);
  window.visualViewport?.addEventListener("scroll", syncViewport);
});
onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener("resize", syncViewport);
  window.visualViewport?.removeEventListener("scroll", syncViewport);
});

const peekPx = computed(() => Math.round(HANDLE_PX + PEEK_ROW_PX + bottomHeight.value));
const upPx = computed(() => Math.max(peekPx.value + 120, Math.round(props.upHeight)));
const snapPoints = computed(() => [`${peekPx.value}px`, `${upPx.value}px`]);
const visiblePx = computed(() => (down.value ? peekPx.value : upPx.value));

const activeSnap = computed<string | number | null>({
  get: () => (down.value ? snapPoints.value[0]! : snapPoints.value[1]!),
  set: (value) => {
    down.value = value === snapPoints.value[0];
  },
});

// ---- Desktop: a resizable right-hand column (drag its left edge) ----------------------------
const WIDTH_KEY = "evie.player.threadWidth";
const MIN_WIDTH = 340;
const MAX_WIDTH = 640;
const DEFAULT_WIDTH = 440;
// The player keeps at least this much so the video never gets squeezed out.
const PLAYER_MIN = 420;

const width = ref(DEFAULT_WIDTH);
// No slide on first paint: a panel restored as hidden should just start closed.
const animate = ref(false);

onMounted(() => {
  window.setTimeout(() => {
    animate.value = true;
  }, 150);
});
const resizing = ref(false);
const viewportWidth = ref(1440);

const maxWidth = computed(() => Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, viewportWidth.value - PLAYER_MIN)));
const shownWidth = computed(() => Math.min(Math.max(width.value, MIN_WIDTH), maxWidth.value));

function syncWidth(): void {
  viewportWidth.value = window.innerWidth;
}

onMounted(() => {
  syncWidth();
  window.addEventListener("resize", syncWidth);

  try {
    const saved = Number(window.localStorage.getItem(WIDTH_KEY));

    if (saved >= MIN_WIDTH && saved <= MAX_WIDTH) {
      width.value = saved;
    }
  } catch {
    // Storage blocked: keep the default.
  }
});
onBeforeUnmount(() => window.removeEventListener("resize", syncWidth));

function saveWidth(): void {
  try {
    window.localStorage.setItem(WIDTH_KEY, String(Math.round(shownWidth.value)));
  } catch {
    // Not critical.
  }
}

function setWidth(px: number): void {
  width.value = Math.min(Math.max(px, MIN_WIDTH), maxWidth.value);
}

function startResize(event: PointerEvent): void {
  const handle = event.currentTarget as HTMLElement;
  const startX = event.clientX;
  const startWidth = shownWidth.value;

  handle.setPointerCapture(event.pointerId);
  resizing.value = true;

  const move = (next: PointerEvent): void => setWidth(startWidth + (startX - next.clientX));
  const end = (): void => {
    resizing.value = false;
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", end);
    handle.removeEventListener("pointercancel", end);
    saveWidth();
  };

  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
}

function nudgeWidth(event: KeyboardEvent): void {
  const step = event.shiftKey ? 48 : 16;

  if (event.key === "ArrowLeft") {
    setWidth(shownWidth.value + step);
  } else if (event.key === "ArrowRight") {
    setWidth(shownWidth.value - step);
  } else {
    return;
  }

  event.preventDefault();
  saveWidth();
}

function resetWidth(): void {
  setWidth(DEFAULT_WIDTH);
  saveWidth();
}

watch(
  [visiblePx, () => props.desktop],
  ([px, desktop]) => emit("height", desktop ? 0 : px),
  { immediate: true },
);
</script>

<template>
  <!--
    Desktop: the column animates its width to 0 and the content, pinned to the panel's left edge,
    slides out to the right under the clip. The video column grows into the space as it goes.
  -->
  <section
    v-if="desktop"
    class="panel-slide relative flex-none"
    :class="{ 'select-none': resizing, 'panel-slide-still': resizing || !animate }"
    :style="{ width: hidden ? '0px' : `${shownWidth}px` }"
    :aria-hidden="hidden || undefined"
    :inert="hidden || undefined"
  >
    <!-- Drag the left edge to resize; double-click resets. -->
    <div
      v-if="!hidden"
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize thread"
      :aria-valuenow="Math.round(shownWidth)"
      :aria-valuemin="MIN_WIDTH"
      :aria-valuemax="Math.round(maxWidth)"
      tabindex="0"
      class="group absolute inset-y-0 -left-[6px] z-10 flex w-3 cursor-col-resize touch-none items-center justify-center outline-none"
      @pointerdown.prevent="startResize"
      @dblclick="resetWidth"
      @keydown="nudgeWidth"
    >
      <span
        class="h-9 w-1 rounded-full transition-colors duration-200"
        :class="resizing ? 'bg-[#0011ff]' : 'bg-line-strong group-hover:bg-fg-5 group-focus-visible:bg-[#0011ff]'"
      />
    </div>
    <div class="absolute inset-0 overflow-hidden">
      <div
        class="panel-fade absolute inset-y-0 left-0 flex min-h-0 flex-col border-l border-hairline bg-panel"
        :class="hidden ? 'opacity-0' : 'opacity-100'"
        :style="{ width: `${shownWidth}px` }"
      >
        <slot name="head" />
        <slot name="thread" />
        <div v-if="showBottom !== false" class="flex w-full flex-col gap-2.5 px-4 pb-4">
          <slot name="bottom" />
        </div>
      </div>
    </div>
  </section>

  <template v-else>
    <UDrawer
      v-model:active-snap-point="activeSnap"
      :open="true"
      :snap-points="snapPoints"
      :modal="false"
      :overlay="false"
      :dismissible="false"
      :handle="false"
      title="Review thread"
      :ui="{
        content: 'z-30 inset-x-0 bottom-0 mt-0 h-lvh max-h-none rounded-t-[16px] bg-panel text-fg ring-0 shadow-[inset_0_1px_0_var(--av-line)]',
      }"
    >
      <template #content>
        <!-- Fixed at the up height so snapping only slides the drawer, never re-lays it out. -->
        <div class="flex flex-col" :style="{ height: `${upPx}px`, paddingBottom: `${bottomHeight}px` }">
          <button
            type="button"
            class="flex w-full shrink-0 justify-center pt-2 pb-1.5"
            :style="{ height: `${HANDLE_PX}px` }"
            :aria-label="down ? 'Show the thread' : 'Hide the thread'"
            @click="down = !down"
          >
            <span class="h-1 w-9 rounded-[2px] bg-fg-6" />
          </button>
          <div class="relative flex min-h-0 flex-1 flex-col">
            <div
              class="flex min-h-0 flex-1 flex-col transition-opacity duration-300"
              :class="down ? 'pointer-events-none opacity-0' : 'opacity-100'"
              :aria-hidden="down"
            >
              <slot name="thread" />
            </div>
            <div
              class="absolute inset-x-0 top-0 transition-opacity duration-300"
              :class="down ? 'opacity-100' : 'pointer-events-none opacity-0'"
              :style="{ height: `${PEEK_ROW_PX}px` }"
              :aria-hidden="!down"
            >
              <slot name="peek" />
            </div>
          </div>
        </div>
      </template>
    </UDrawer>

    <!-- Tray + composer: above the drawer, below the Pick agent drawer (z-50). -->
    <Teleport to="body">
      <div
        ref="bottom"
        class="fixed inset-x-0 z-40 flex flex-col bg-panel transition-[bottom] duration-150"
        :style="{ bottom: `${keyboardInset}px` }"
      >
        <slot name="bottom" />
      </div>
    </Teleport>
  </template>
</template>

<style>
/* Same curve as the phone drawer (Vaul), a little longer so the slide reads. */
.panel-slide {
  transition: width 0.42s cubic-bezier(0.32, 0.72, 0, 1);
}

.panel-slide.panel-slide-still {
  transition: none;
}

.panel-fade {
  transition: opacity 0.3s ease;
}

@media (prefers-reduced-motion: reduce) {
  .panel-slide,
  .panel-fade {
    transition: none;
  }
}
</style>
