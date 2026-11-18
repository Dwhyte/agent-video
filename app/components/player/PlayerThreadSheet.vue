<script setup lang="ts">
/**
 * Desktop thread column on the right of the player. Drag its left edge to resize; it slides shut
 * when hidden. Phones use PlayerPhoneShell instead.
 */
defineProps<{
  /** The tray and composer only show on the Notes tab. */
  showBottom?: boolean;
  /** The panel slides shut (› in its tab bar) instead of unmounting. */
  hidden?: boolean;
}>();

// ---- Resizable width (drag the left edge) ----------------------------------------------------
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
</script>

<template>
  <!--
    Desktop: the column animates its width to 0 and the content, pinned to the panel's left edge,
    slides out to the right under the clip. The video column grows into the space as it goes.
  -->
  <section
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
</template>

<style>
/* Same curve as the phone sheet, a little longer so the slide reads. */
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
