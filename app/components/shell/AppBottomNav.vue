<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppTooltip from "~/components/ui/AppTooltip.vue";
import { appNavItems, appSideNavItems, isAppNavPathActive } from "~/constants/appNav";
import { useSnackbar } from "~/composables/useSnackbar";
import { useSoftDeleteReel } from "~/features/reels/mutations";
import { useReelSelectionStore } from "~/stores/reelSelection";

const emit = defineEmits<{
  openNav: [];
  openCreate: [];
}>();

const display = useDisplay();
const route = useRoute();
const selection = useReelSelectionStore();
const { showSnackbar } = useSnackbar();
const { mutateAsync: softDeleteReel } = useSoftDeleteReel();

const isDesktop = computed(() => display.mdAndUp.value);
const confirmOpen = ref(false);
const deleting = ref(false);
const navLayer = ref<HTMLElement | null>(null);
const selectLayer = ref<HTMLElement | null>(null);
const pillWidthPx = ref<number | null>(null);

let layerResizeObserver: ResizeObserver | null = null;

function layerWidth(layer: HTMLElement | null): number {
  if (!layer) {
    return 0;
  }

  return Math.ceil(layer.scrollWidth);
}

function syncPillWidth(): void {
  const nextWidth = selection.hasSelection
    ? layerWidth(selectLayer.value)
    : layerWidth(navLayer.value);

  if (nextWidth > 0) {
    pillWidthPx.value = nextWidth;
  }
}

type BottomNavAction =
  | { id: string; label: string; icon: string; kind: "menu" | "create" }
  | {
      id: string;
      label: string;
      icon: string;
      kind: "link" | "home";
      to: string;
    };

const actions = computed<BottomNavAction[]>(() => {
  const firstAction: BottomNavAction = isDesktop.value
    ? {
        id: "library",
        label: "Library",
        icon: "hugeicons:folder-library",
        kind: "home",
        to: "/",
      }
    : { id: "menu", label: "Menu", icon: "lucide:menu", kind: "menu" };

  return [
    firstAction,
    ...appNavItems
      .filter((item) => item.to)
      .map((item) => ({
        id: item.key,
        label: item.label,
        icon: item.icon,
        kind: "link" as const,
        to: item.to!,
      })),
    { id: "new", label: "Upload", icon: "lucide:plus", kind: "create" },
  ];
});

const deleteTitle = computed(() => {
  if (selection.count === 1) {
    return "Delete reel?";
  }

  return `Delete ${selection.count} reels?`;
});

const deleteBody = computed(() => {
  if (selection.count === 1) {
    return `${selection.selectedTitles[0] || "This reel"} will move to Recently deleted. You can restore it from there.`;
  }

  return "These reels will move to Recently deleted. You can restore them from there.";
});

function isLinkAction(
  action: BottomNavAction,
): action is Extract<BottomNavAction, { kind: "link" | "home" }> {
  return action.kind === "link" || action.kind === "home";
}

function isActionActive(
  action: Extract<BottomNavAction, { to: string }>,
): boolean {
  const sideItem = appSideNavItems.find((item) => item.key === action.id);

  if (sideItem) {
    return isAppNavPathActive(route.path, sideItem.to, sideItem.match);
  }

  return isAppNavPathActive(route.path, action.to);
}

function actionClasses(): string {
  return "bottom-nav-action shrink-0 text-white";
}

function onAction(action: BottomNavAction): void {
  if (selection.hasSelection) {
    return;
  }

  if (action.kind === "menu") {
    emit("openNav");
    return;
  }

  if (action.kind === "create") {
    emit("openCreate");
  }
}

function openDeleteConfirm(): void {
  if (!selection.hasSelection || deleting.value) {
    return;
  }

  confirmOpen.value = true;
}

function cancelDelete(): void {
  confirmOpen.value = false;
}

async function confirmDelete(): Promise<void> {
  const reelIds = [...selection.selectedIds];

  confirmOpen.value = false;

  if (reelIds.length === 0 || deleting.value) {
    return;
  }

  deleting.value = true;

  try {
    await Promise.all(reelIds.map((reelId) => softDeleteReel(reelId)));

    showSnackbar(
      reelIds.length === 1
        ? "Reel moved to Recently deleted."
        : `${reelIds.length} reels moved to Recently deleted.`,
      "success",
    );
    selection.clear();
  } catch {
    showSnackbar("Could not delete the selected reels.", "error");
  } finally {
    deleting.value = false;
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== "Escape" || !selection.hasSelection) {
    return;
  }

  confirmOpen.value = false;
  selection.clear();
}

watch(
  () => route.path,
  () => {
    selection.clear();
    confirmOpen.value = false;
  },
);

watch(
  () => selection.hasSelection,
  async () => {
    await nextTick();
    syncPillWidth();
  },
);

watch(actions, async () => {
  await nextTick();
  syncPillWidth();
});

onMounted(() => {
  window.addEventListener("keydown", onKeydown);

  void nextTick().then(() => {
    syncPillWidth();

    layerResizeObserver = new ResizeObserver(() => {
      syncPillWidth();
    });

    if (navLayer.value) {
      layerResizeObserver.observe(navLayer.value);
    }

    if (selectLayer.value) {
      layerResizeObserver.observe(selectLayer.value);
    }
  });
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);
  layerResizeObserver?.disconnect();
});
</script>

<template>
  <nav
    class="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4"
    style="bottom: max(22px, env(safe-area-inset-bottom, 0px))"
    :aria-label="selection.hasSelection ? 'Reel selection' : 'Quick actions'"
  >
    <div
      data-floating-container-inner
      class="bottom-nav-pill bg-shell-ink pointer-events-auto relative rounded-[14px] px-1.5 py-1.5 shadow-[0_12px_30px_rgba(10,10,11,0.45)]"
    >
      <div
        class="bottom-nav-stack"
        :class="{ 'bottom-nav-stack--sized': pillWidthPx !== null }"
        :style="
          pillWidthPx !== null ? { '--pill-width': `${pillWidthPx}px` } : undefined
        "
      >
        <div
          ref="navLayer"
          class="bottom-nav-layer flex items-center gap-1.5"
          :class="
            selection.hasSelection
              ? 'pointer-events-none opacity-0'
              : 'opacity-100'
          "
          :aria-hidden="selection.hasSelection"
        >
          <template v-for="action in actions" :key="action.id">
            <AppTooltip :text="action.label" :disabled="!isDesktop">
              <template #activator="tooltipProps">
                <v-btn
                  v-if="isLinkAction(action)"
                  v-bind="tooltipProps"
                  :to="action.to"
                  :icon="action.icon"
                  variant="text"
                  rounded="lg"
                  density="comfortable"
                  :class="actionClasses()"
                  :aria-label="action.label"
                  :active="isActionActive(action)"
                  :tabindex="selection.hasSelection ? -1 : undefined"
                />

                <v-btn
                  v-else
                  v-bind="tooltipProps"
                  :icon="action.icon"
                  variant="text"
                  rounded="lg"
                  density="comfortable"
                  :class="actionClasses()"
                  :aria-label="action.label"
                  :tabindex="selection.hasSelection ? -1 : undefined"
                  @click="onAction(action)"
                />
              </template>
            </AppTooltip>
          </template>
        </div>

        <div
          ref="selectLayer"
          class="bottom-nav-layer bottom-nav-layer--select flex items-center"
          :class="
            selection.hasSelection
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          "
          :aria-hidden="!selection.hasSelection"
        >
          <span class="px-2 text-sm font-medium whitespace-nowrap text-white">
            {{ selection.count }} selected
          </span>
          <v-btn
            color="error"
            variant="flat"
            rounded="lg"
            class="bottom-nav-select-delete"
            prepend-icon="lucide:trash-2"
            :disabled="deleting"
            :tabindex="selection.hasSelection ? 0 : -1"
            @click="openDeleteConfirm"
          >
            Delete
          </v-btn>
          <v-btn
            icon="lucide:x"
            variant="text"
            rounded="lg"
            density="comfortable"
            class="bottom-nav-action text-white"
            aria-label="Clear selection"
            :tabindex="selection.hasSelection ? 0 : -1"
            @click="selection.clear()"
          />
        </div>
      </div>
    </div>
  </nav>

  <v-dialog
    v-model="confirmOpen"
    max-width="400"
    persistent
    scrim="rgba(0, 0, 0, 0.45)"
  >
    <v-card class="bg-card rounded-2xl">
      <v-card-text class="px-5 pb-2 pt-5">
        <p class="text-foreground text-lg font-semibold tracking-tight">
          {{ deleteTitle }}
        </p>
        <p class="text-muted-foreground text-body-sm mt-2 leading-relaxed">
          {{ deleteBody }}
        </p>
      </v-card-text>
      <v-card-actions class="px-5 pb-5 pt-2">
        <v-btn variant="tonal" rounded="lg" @click="cancelDelete">Cancel</v-btn>
        <v-spacer />
        <v-btn
          color="error"
          variant="flat"
          rounded="lg"
          :loading="deleting"
          @click="confirmDelete"
        >
          {{ selection.count === 1 ? "Delete reel" : "Delete reels" }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.bottom-nav-pill {
  display: flex;
  min-height: 52px;
  align-items: center;
}

.bottom-nav-stack {
  position: relative;
  overflow: hidden;
  height: 40px;
  width: max-content;
  transition: width 480ms cubic-bezier(0.22, 1, 0.36, 1);
}

.bottom-nav-stack--sized {
  width: var(--pill-width);
}

.bottom-nav-layer {
  position: absolute;
  top: 0;
  left: 0;
  height: 40px;
  width: max-content;
  transition: opacity 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

.bottom-nav-layer--select {
  box-sizing: border-box;
  min-width: 18rem;
  justify-content: space-between;
  gap: 16px;
  padding-inline: 10px;
}

.bottom-nav-action.v-btn,
.bottom-nav-select-delete.v-btn {
  height: 40px;
}

.bottom-nav-action.v-btn {
  width: 40px;
}

.bottom-nav-select-delete.v-btn {
  min-width: 0;
  padding-inline: 14px;
}

.bottom-nav-action :deep(.v-icon),
.bottom-nav-select-delete :deep(.v-icon) {
  font-size: 20px;
}

@media (prefers-reduced-motion: reduce) {
  .bottom-nav-pill,
  .bottom-nav-stack,
  .bottom-nav-layer {
    transition: none;
  }
}
</style>
