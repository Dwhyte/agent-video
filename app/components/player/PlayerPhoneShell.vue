<script setup lang="ts">
import AgentMark from "~/components/onboarding/AgentMark.vue";
import type { PlayerPanelTab } from "~/components/player/PlayerPanelTabs.vue";

/**
 * Phone review (Evie Flow v3 · 10d light, 10e dark).
 *
 * Closed: the card (header + tall video) fills the screen over a dark bar with the tab chips,
 * the send pill and the quick composer. Open: the card shrinks to a letterboxed strip and the
 * sheet (segmented tabs, panel; on Notes also the batch tray and composer) sits under it. Full:
 * the video folds away under the header and the sheet takes the rest.
 *
 * One number, `--sheet-p` (0 closed, 1 open, 2 full), drives the card height, video fit, sheet
 * position, the bar/sheet crossfade and the send pill's slide. Dragging writes it every frame; on
 * release it snaps and a transition on the registered property animates everything on one curve.
 */
export type PhoneSnap = 0 | 1 | 2;

const props = defineProps<{
  /** Notes waiting in the next batch. */
  queueCount: number;
  bottomInset?: number;
  agent: { name: string; kind: string } | null;
  sending: boolean;
  needsAgent: boolean;
}>();

const tab = defineModel<PlayerPanelTab>("tab", { required: true });
const snap = defineModel<PhoneSnap>("snap", { default: 0 });
const emit = defineEmits<{ send: [] }>();

defineSlots<{
  header(): unknown;
  video(): unknown;
  /** Closed: the one-row composer. */
  bar(): unknown;
  /** Closed: the Next batch row above the composer. */
  barTray(): unknown;
  /** Open: the active tab's panel. */
  panel(): unknown;
  /** Open, Notes tab: batch tray and composer. */
  notes(): unknown;
}>();

const HEADER = 52;
const GAP = 8;

// ---- Screen size (follows the iOS keyboard) -------------------------------------------------
const root = ref<HTMLElement | null>(null);
const viewportHeight = ref(844);
const screenH = computed(() => Math.max(0, viewportHeight.value - (props.bottomInset ?? 0)));
const screenTop = ref(0);
const safeTop = ref(0);

function syncScreen(): void {
  const viewport = window.visualViewport;
  viewportHeight.value = Math.round(viewport?.height ?? window.innerHeight);
  screenTop.value = Math.round(viewport?.offsetTop ?? 0);

  if (card.value) {
    safeTop.value = Number.parseFloat(getComputedStyle(card.value).paddingTop) || 0;
  }
}

onMounted(() => {
  syncScreen();
  window.addEventListener("resize", syncScreen);
  window.visualViewport?.addEventListener("resize", syncScreen);
  window.visualViewport?.addEventListener("scroll", syncScreen);
});
onBeforeUnmount(() => {
  window.removeEventListener("resize", syncScreen);
  window.visualViewport?.removeEventListener("resize", syncScreen);
  window.visualViewport?.removeEventListener("scroll", syncScreen);
});

// ---- Measured parts -------------------------------------------------------------------------
const card = ref<HTMLElement | null>(null);
const bar = ref<HTMLElement | null>(null);
const column = ref<HTMLElement | null>(null);
const notesBottom = ref<HTMLElement | null>(null);
const barH = ref(180);

/** Where the send pill sits closed (bar's batch row) and open (sheet's batch row), from the bottom-right. */
const pillAt = reactive({ closed: null as Slot | null, open: null as Slot | null });
type Slot = { right: number; bottom: number; width: number; height: number };

let frame = 0;

function measure(): void {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const rootEl = root.value;

    if (!rootEl) {
      return;
    }

    if (bar.value) {
      barH.value = bar.value.offsetHeight;
    }

    const rootRect = rootEl.getBoundingClientRect();
    const closedSlot = bar.value?.querySelector<HTMLElement>("[data-pill-slot]");
    const openSlot = notesBottom.value?.querySelector<HTMLElement>("[data-pill-slot]");
    const columnRect = column.value?.getBoundingClientRect();

    pillAt.closed = closedSlot ? slotFrom(closedSlot.getBoundingClientRect(), rootRect.right, rootRect.bottom) : null;
    pillAt.open = openSlot && columnRect ? slotFrom(openSlot.getBoundingClientRect(), columnRect.right, columnRect.bottom) : null;
  });
}

function slotFrom(rect: DOMRect, right: number, bottom: number): Slot {
  return { right: right - rect.right, bottom: bottom - rect.bottom, width: rect.width, height: rect.height };
}

let observer: ResizeObserver | null = null;


onMounted(() => {
  observer = new ResizeObserver(measure);
  watch(
    [root, bar, column, notesBottom],
    (els) => {
      observer?.disconnect();
      els.forEach((el) => el && observer?.observe(el));
      measure();
    },
    { immediate: true, flush: "post" },
  );
});
onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
});
watch([() => props.queueCount, () => props.needsAgent, tab], () => nextTick(measure));

// ---- Geometry: card height closed → open → full ---------------------------------------------
const c0 = computed(() => Math.max(safeTop.value + HEADER + 120, screenH.value - barH.value));
const c1 = computed(() => {
  const video = Math.round(Math.min(210, Math.max(150, screenH.value * 0.24)));
  return Math.min(c0.value, safeTop.value + HEADER + 6 + video + 12);
});
const c2 = computed(() => safeTop.value + HEADER);

function cardAt(p: number): number {
  const open = Math.min(Math.max(p, 0), 1);
  const full = Math.min(Math.max(p - 1, 0), 1);

  return c0.value - (c0.value - c1.value) * open - (c1.value - c2.value) * full;
}

function progressAtCard(height: number): number {
  if (height >= c1.value) {
    const span = c0.value - c1.value;
    return span > 0 ? Math.min(1, Math.max(0, (c0.value - height) / span)) : 1;
  }

  const span = c1.value - c2.value;
  return span > 0 ? Math.min(2, 1 + (c1.value - height) / span) : 2;
}

// ---- Progress and drag ----------------------------------------------------------------------
const progress = ref<number>(snap.value);
const dragging = ref(false);

watch(snap, (value) => {
  if (!dragging.value) {
    progress.value = value;
  }
});

type Sample = { y: number; t: number };
let gesture: { startY: number; startCard: number; samples: Sample[] } | null = null;
let suppressClick = false;

function beginDrag(y: number): void {
  dragging.value = true;
  gesture = { startY: y, startCard: cardAt(progress.value), samples: [{ y, t: performance.now() }] };
}

function moveDrag(y: number): void {
  if (!gesture) {
    return;
  }

  const now = performance.now();
  gesture.samples.push({ y, t: now });
  gesture.samples = gesture.samples.filter((sample) => now - sample.t < 100);
  progress.value = progressAtCard(gesture.startCard + (y - gesture.startY));
}

function endDrag(): void {
  if (!gesture) {
    return;
  }

  const first = gesture.samples[0]!;
  const last = gesture.samples[gesture.samples.length - 1]!;
  const velocity = last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
  const projected = cardAt(progress.value) + velocity * 180;
  const from = snap.value;

  let next = ([0, 1, 2] as PhoneSnap[]).reduce((best, candidate) =>
    Math.abs(cardAt(candidate) - projected) < Math.abs(cardAt(best) - projected) ? candidate : best,
  );

  // A clear flick always moves at least one step that way.
  if (next === from && Math.abs(velocity) > 0.35) {
    next = Math.min(2, Math.max(0, from + (velocity < 0 ? 1 : -1))) as PhoneSnap;
  }

  gesture = null;
  dragging.value = false;
  progress.value = next;
  snap.value = next;
}

// Grab bar and tabs: pointer events. Capture only once it's a drag, so taps still reach buttons.
let pending: { id: number; y: number; el: HTMLElement } | null = null;

function onGrabDown(event: PointerEvent): void {
  if (event.button === 0) {
    pending = { id: event.pointerId, y: event.clientY, el: event.currentTarget as HTMLElement };
  }
}

function onGrabMove(event: PointerEvent): void {
  if (dragging.value) {
    moveDrag(event.clientY);
    return;
  }

  if (pending && pending.id === event.pointerId && Math.abs(event.clientY - pending.y) > 6) {
    pending.el.setPointerCapture(event.pointerId);
    beginDrag(pending.y);
    moveDrag(event.clientY);
  }
}

function onGrabUp(): void {
  if (dragging.value) {
    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 0);
    endDrag();
  }

  pending = null;
}

// Panel content: pulling down while its list is at the top moves the sheet instead.
const content = ref<HTMLElement | null>(null);
let touch: { y: number; scroller: HTMLElement | null; decided: boolean } | null = null;

function onTouchStart(event: TouchEvent): void {
  const target = event.target as HTMLElement | null;
  touch = { y: event.touches[0]!.clientY, scroller: target?.closest<HTMLElement>(".thread-scroll") ?? null, decided: false };
}

function onTouchMove(event: TouchEvent): void {
  if (!touch) {
    return;
  }

  const y = event.touches[0]!.clientY;

  if (dragging.value) {
    event.preventDefault();
    moveDrag(y);
    return;
  }

  if (touch.decided || Math.abs(y - touch.y) < 6) {
    return;
  }

  touch.decided = true;

  if (y > touch.y && snap.value > 0 && (touch.scroller?.scrollTop ?? 0) <= 0) {
    event.preventDefault();
    beginDrag(y);
  }
}

function onTouchEnd(): void {
  if (dragging.value) {
    endDrag();
  }

  touch = null;
}

onMounted(() => {
  const el = content.value;
  el?.addEventListener("touchstart", onTouchStart, { passive: true });
  el?.addEventListener("touchmove", onTouchMove, { passive: false });
  el?.addEventListener("touchend", onTouchEnd);
  el?.addEventListener("touchcancel", onTouchEnd);
});
onBeforeUnmount(() => {
  const el = content.value;
  el?.removeEventListener("touchstart", onTouchStart);
  el?.removeEventListener("touchmove", onTouchMove);
  el?.removeEventListener("touchend", onTouchEnd);
  el?.removeEventListener("touchcancel", onTouchEnd);
});

// ---- Taps -----------------------------------------------------------------------------------
function openTab(next: PlayerPanelTab): void {
  if (suppressClick) {
    return;
  }

  tab.value = next;

  if (snap.value === 0) {
    snap.value = 1;
  }
}

function close(): void {
  if (!suppressClick) {
    snap.value = 0;
  }
}

function onPill(): void {
  if (props.needsAgent) {
    openTab("agent");
    return;
  }

  emit("send");
}

// ---- Tabs -----------------------------------------------------------------------------------
const tabs = computed(() => [
  { id: "notes" as const, label: "Notes" },
  { id: "versions" as const, label: "Versions" },
  { id: "agent" as const, label: props.agent?.name ?? "Agent" },
  { id: "assets" as const, label: "Assets" },
  { id: "info" as const, label: "Info" },
]);

// Both tab rows scroll sideways when the names don't fit, fading at the edge with more to see.
// touch-pan-x lets the row scroll while an up/down drag still moves the sheet.
const barTabs = ref<HTMLElement | null>(null);
const sheetTabs = ref<HTMLElement | null>(null);
const barFade = useScrollFade(barTabs);
const sheetFade = useScrollFade(sheetTabs);

/** Keep the open tab in view when it changes. */
watch(tab, () => {
  nextTick(() => {
    for (const row of [barTabs.value, sheetTabs.value]) {
      row?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    }
  });
});

const hasPill = computed(() => props.queueCount > 0);
const pillLabel = computed(() => {
  const notes = props.queueCount === 1 ? "1 note" : `${props.queueCount} notes`;
  return props.needsAgent ? `Pick an agent for ${notes}` : `Send ${notes} to ${props.agent?.name ?? "your agent"}`;
});

const rootStyle = computed(() => {
  const closed = pillAt.closed;
  const open = pillAt.open ?? closed;

  return {
    height: `${screenH.value}px`,
    transform: screenTop.value ? `translateY(${screenTop.value}px)` : undefined,
    "--sheet-p": String(progress.value),
    "--c0": `${c0.value}px`,
    "--c1": `${c1.value}px`,
    "--c2": `${c2.value}px`,
    "--open-h": `${screenH.value - c1.value - GAP}px`,
    "--pr0": `${closed?.right ?? 12}px`,
    "--pb0": `${closed?.bottom ?? 0}px`,
    "--pw0": `${closed?.width ?? 0}px`,
    "--pr1": `${open?.right ?? 12}px`,
    "--pb1": `${open?.bottom ?? 0}px`,
    "--pw1": `${open?.width ?? 0}px`,
  };
});
</script>

<template>
  <div ref="root" :data-open="snap > 0 || undefined" class="rv fixed inset-x-0 top-0 overflow-hidden bg-[var(--av-rv-root)]" :class="{ 'is-dragging': dragging }" :style="rootStyle">
    <!-- Card: header + video -->
    <div ref="card" class="rv-card absolute inset-x-0 top-0 z-[1] flex flex-col overflow-hidden bg-[var(--av-rv-head)] pt-[env(safe-area-inset-top)] text-fg">
      <slot name="header" />
      <div class="rv-vidwrap flex min-h-0 flex-1">
        <div class="rv-vid relative min-w-0 flex-1 overflow-hidden rounded-[14px] bg-black">
          <slot name="video" />
        </div>
      </div>
    </div>

    <!-- Closed: dark bar under the video -->
    <div ref="bar" class="rv-bar absolute inset-x-0 bottom-0 z-[2] flex flex-col gap-3 px-3 pt-3 pb-[max(28px,env(safe-area-inset-bottom))]" :inert="snap > 0 || undefined">
      <div class="flex touch-none flex-col gap-3 select-none" @pointerdown="onGrabDown" @pointermove="onGrabMove" @pointerup="onGrabUp" @pointercancel="onGrabUp">
        <button type="button" aria-label="Show notes" class="-mt-2 -mb-1.5 flex h-5 items-center justify-center" @click="openTab('notes')">
          <span class="h-[5px] w-10 rounded-[3px] bg-[var(--av-rv-bar-grab)]" />
        </button>
        <!-- Chips share the full row. -->
        <div
          ref="barTabs"
          class="tab-scroll -mx-3 flex h-11 touch-pan-x items-center gap-1.5 overflow-x-auto px-3"
          :style="barFade.style.value"
        >
          <button
            v-for="item in tabs"
            :key="item.id"
            type="button"
            :aria-selected="tab === item.id"
            class="flex h-[34px] shrink-0 grow items-center justify-center gap-1.5 rounded-[10px] bg-[var(--av-rv-bar-chip)] px-2.5 text-sm font-medium whitespace-nowrap text-[var(--av-rv-bar-chip-fg)] active:bg-[var(--av-rv-bar-chip-press)]"
            @click="openTab(item.id)"
          >
            <AgentMark v-if="item.id === 'agent' && agent" :kind="agent.kind" size="tile" class="!size-[15px]" />
            <span class="truncate">{{ item.label }}</span>
            <span
              v-if="item.id === 'notes' && queueCount > 0"
              class="flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-[var(--av-rv-root)] px-1 text-[11px] font-bold text-[var(--av-rv-bar-fg)]"
            >
              {{ queueCount }}
            </span>
          </button>
        </div>
      </div>
      <!-- Next batch, reachable without opening the sheet. Slides open with the first note. -->
      <div
        class="rv-bar-tray grid"
        :class="hasPill ? 'grid-rows-[1fr]' : '-mt-3 grid-rows-[0fr]'"
        :inert="!hasPill || undefined"
      >
        <div class="min-h-0 overflow-hidden">
          <slot name="barTray" />
        </div>
      </div>
      <slot name="bar" />
    </div>

    <!-- Open: the sheet -->
    <section class="rv-sheet absolute inset-x-0 bottom-0 z-[1] overflow-hidden rounded-t-[24px] bg-[var(--av-rv-card)] text-fg" aria-label="Review panel" :inert="snap === 0 || undefined">
      <div ref="column" class="rv-column flex flex-col">
        <div class="flex shrink-0 touch-none flex-col select-none" @pointerdown="onGrabDown" @pointermove="onGrabMove" @pointerup="onGrabUp" @pointercancel="onGrabUp">
          <button type="button" aria-label="Close sheet" class="flex h-[22px] shrink-0 items-center justify-center" @click="close">
            <span class="h-[5px] w-10 rounded-[3px] bg-[var(--av-rv-grab)]" />
          </button>
          <div class="border-b border-hairline px-3 pb-1.5">
            <div
              ref="sheetTabs"
              role="tablist"
              aria-label="Panel"
              class="tab-scroll flex touch-pan-x gap-0.5 overflow-x-auto rounded-chrome-menu bg-[var(--av-rv-btn)] p-[3px]"
              :style="sheetFade.style.value"
            >
              <button
                v-for="item in tabs"
                :key="item.id"
                type="button"
                role="tab"
                :aria-selected="tab === item.id"
                class="flex h-[34px] shrink-0 grow items-center justify-center gap-[5px] rounded-[9px] px-3 text-sm font-semibold whitespace-nowrap"
                :class="tab === item.id ? 'bg-[var(--av-rv-seg-on)] text-fg shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-fg-3'"
                @click="openTab(item.id)"
              >
                <span class="truncate">{{ item.label }}</span>
                <span
                  v-if="item.id === 'notes' && queueCount > 0"
                  class="flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-fg px-1 text-[11px] font-bold text-[var(--av-rv-card)]"
                >
                  {{ queueCount }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div ref="content" class="flex min-h-0 flex-1 flex-col overscroll-contain">
          <slot name="panel" />
        </div>

        <div v-if="tab === 'notes'" ref="notesBottom" class="flex shrink-0 flex-col gap-2.5 px-3 pt-1.5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <slot name="notes" />
        </div>
      </div>
    </section>

    <!-- Send pill: on the bar's batch row when closed, slides to the sheet's batch row when open. -->
    <Transition name="rv-pill">
      <button
        v-if="hasPill"
        type="button"
        class="rv-pill absolute z-[3] flex items-center justify-center gap-1.5 rounded-full text-xs font-bold tabular-nums disabled:opacity-60"
        :class="{ 'has-open-slot': tab === 'notes' && pillAt.open }"
        :aria-label="pillLabel"
        :disabled="sending"
        @click="onPill"
      >
        <UIcon
          :name="sending ? 'i-lucide-loader-circle' : needsAgent ? 'i-lucide-user-round' : 'i-lucide-send'"
          class="size-3"
          :class="sending ? 'animate-spin' : ''"
        />
        {{ queueCount }}
      </button>
    </Transition>
  </div>
</template>

<style>
.tab-scroll {
  scrollbar-width: none;
}

.tab-scroll::-webkit-scrollbar {
  display: none;
}

.rv {
  --q: clamp(0, var(--sheet-p), 1);
  --full: clamp(0, var(--sheet-p) - 1, 1);
  /* Card height: c0 closed → c1 open → c2 full (header only). */
  --c: calc(var(--c0) - (var(--c0) - var(--c1)) * var(--q) - (var(--c1) - var(--c2)) * var(--full));

  transition: --sheet-p 0.5s cubic-bezier(0.32, 0.72, 0, 1);
}

.rv[data-open] {
  --rv-fit: contain;
}

.rv.is-dragging {
  transition: none;
}

.rv-card {
  height: var(--c);
  border-radius: 0 0 28px 28px;
  box-shadow: 0 1px 0 var(--av-rv-head-ring);
}

.rv-vidwrap {
  /* 12px all round closed, 6px on top open, nothing once it folds away. */
  padding: calc((12px - 6px * var(--q)) * (1 - var(--full))) calc(12px * (1 - var(--full))) calc(12px * (1 - var(--full)));
}

.rv-vid {
  opacity: clamp(0, (1 - var(--full)) * 2, 1);
  /* Read by PlayerVideo's fill mode to ease the picture from cover to contain. */
  --vid-h: max(0px, var(--c) - env(safe-area-inset-top, 0px) - 52px - (12px - 6px * var(--q)) - 12px);
}

.rv-bar {
  opacity: clamp(0, 1 - var(--sheet-p) * 4, 1);
}

.rv-sheet {
  top: calc(var(--c) + 8px);
  opacity: clamp(0, var(--sheet-p) * 4, 1);
}

.rv-column {
  height: max(100%, var(--open-h));
}

.rv-pill {
  right: calc(var(--pr0) + (var(--pr1) - var(--pr0)) * var(--q));
  bottom: calc(var(--pb0) + (var(--pb1) - var(--pb0)) * var(--q));
  width: calc(var(--pw0) + (var(--pw1) - var(--pw0)) * var(--q));
  height: calc(30px + 2px * var(--q));
  background: color-mix(in srgb, var(--av-fg) calc(var(--q) * 100%), var(--av-rv-bar-pill));
  color: color-mix(in srgb, var(--av-rv-card) calc(var(--q) * 100%), var(--av-rv-bar-pill-fg));
  /* With no tray row to land on (another tab), it fades with the bar. */
  opacity: clamp(0, 1 - var(--sheet-p) * 4, 1);
}

.rv-pill.has-open-slot {
  opacity: 1;
}

/* Same curve as the sheet. The card follows the bar's height as this opens. */
.rv-bar-tray {
  transition:
    grid-template-rows 0.45s cubic-bezier(0.32, 0.72, 0, 1),
    margin-top 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}

/* In: lands as its room opens. Out: gone before the chips spread back. */
.rv-pill-enter-active {
  transition:
    scale 0.3s cubic-bezier(0.32, 0.72, 0, 1) 0.12s,
    opacity 0.25s ease 0.12s;
}

.rv-pill-leave-active {
  transition:
    scale 0.18s ease,
    opacity 0.18s ease;
}

.rv-pill-enter-from,
.rv-pill-leave-to {
  scale: 0.8;
  opacity: 0 !important;
}

@media (prefers-reduced-motion: reduce) {
  .rv,
  .rv-bar-tray {
    transition: none;
  }
}
</style>
