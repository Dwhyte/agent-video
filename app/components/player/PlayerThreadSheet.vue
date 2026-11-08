<script setup lang="ts">
/**
 * Where the thread lives. Desktop: the right-hand column. Phone: a Nuxt UI Drawer (Vaul) that
 * never closes and snaps between a one-line peek and "up" (everything under the player).
 *
 * Vaul snaps by translating a full-height drawer down by `innerHeight - snap`, so only its top
 * `snap` px are on screen. The inner column is sized to the active snap, which keeps the
 * tray and composer pinned to the visible bottom edge at either snap point.
 */
const props = defineProps<{
  desktop: boolean;
  /** Screen height left for the sheet when it is up (under header + player). */
  upHeight: number;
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

watch(
  [visiblePx, () => props.desktop],
  ([px, desktop]) => emit("height", desktop ? 0 : px),
  { immediate: true },
);
</script>

<template>
  <section
    v-if="desktop"
    class="flex min-h-0 flex-1 flex-col border-l border-[#1c1c1c]"
  >
    <slot name="thread" />
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-2.5 px-7 pb-3.5">
      <slot name="bottom" />
    </div>
  </section>

  <UDrawer
    v-else
    v-model:active-snap-point="activeSnap"
    :open="true"
    :snap-points="snapPoints"
    :modal="false"
    :overlay="false"
    :dismissible="false"
    :handle="false"
    title="Review thread"
    :ui="{
      content: 'inset-x-0 bottom-0 mt-0 h-lvh max-h-none rounded-t-[16px] bg-[#111111] text-[#fafafa] ring-0 shadow-[inset_0_1px_0_#262626]',
    }"
  >
    <template #content>
      <div class="flex flex-col" :style="{ height: `${visiblePx}px` }">
        <button
          type="button"
          class="flex w-full shrink-0 justify-center pt-2 pb-1.5"
          :style="{ height: `${HANDLE_PX}px` }"
          :aria-label="down ? 'Show the thread' : 'Hide the thread'"
          @click="down = !down"
        >
          <span class="h-1 w-9 rounded-[2px] bg-[#404040]" />
        </button>
        <div v-if="down" class="shrink-0" :style="{ height: `${PEEK_ROW_PX}px` }">
          <slot name="peek" />
        </div>
        <div v-show="!down" class="flex min-h-0 flex-1 flex-col">
          <slot name="thread" />
        </div>
        <div ref="bottom" class="mt-auto flex w-full shrink-0 flex-col">
          <slot name="bottom" />
        </div>
      </div>
    </template>
  </UDrawer>
</template>
