<script setup lang="ts">
import { useProjectDraftStore, type DraftAsset } from "~/stores/projectDraft";

const draft = useProjectDraftStore();

const trayUi = {
  content: "bg-elevated text-default",
};

const confirmOpen = ref(false);
const abandoning = ref(false);
const trayContent = ref<HTMLElement | null>(null);

watch(trayContent, (content, _, onCleanup) => {
  if (!content) {
    draft.trayHeight = 0;
    return;
  }

  const measure = () => {
    draft.trayHeight = Math.ceil(content.getBoundingClientRect().height);
  };
  const observer = new ResizeObserver(measure);
  observer.observe(content);
  measure();
  onCleanup(() => {
    observer.disconnect();
    draft.trayHeight = 0;
  });
}, { flush: "post" });

const trayAssets = computed(() =>
  draft.assets.filter((asset) => {
    if (draft.isAssetCancelled(asset.id)) {
      return false;
    }

    return asset.failed || asset.percent < 100;
  }),
);

const toastVisible = computed(
  () =>
    draft.uploadStarted &&
    draft.phase === "upload" &&
    !draft.trayOpen &&
    !draft.trayToastDismissed &&
    trayAssets.value.length > 0,
);

const toastLabel = computed(() => {
  const count = draft.uploadTotal;
  const files = count === 1 ? "1 file" : `${count} files`;
  return `${files} · ${draft.overallPercent}%`;
});

function rowIsActive(asset: DraftAsset): boolean {
  return !asset.failed && asset.percent > 0 && asset.percent < 100;
}

function rowStatus(asset: DraftAsset): string {
  if (asset.failed) {
    return "Failed";
  }

  if (asset.percent >= 100) {
    return "Done";
  }

  if (asset.percent > 0) {
    return `${Math.round(asset.percent)}%`;
  }

  return "Queued";
}

function rowIcon(asset: DraftAsset): string {
  if (asset.failed) {
    return "i-lucide-circle-alert";
  }

  if (asset.percent >= 100) {
    return "i-lucide-circle-check";
  }

  if (asset.percent > 0) {
    return "i-lucide-loader-circle";
  }

  return "i-lucide-clock";
}

function onDocumentPointerDown(event: PointerEvent): void {
  if (!draft.trayOpen || draft.trayCollapsed || confirmOpen.value) {
    return;
  }

  const target = event.target;

  if (!(target instanceof Element)) {
    return;
  }

  if (trayContent.value?.contains(target) || target.closest('[role="dialog"]')) {
    return;
  }

  draft.collapseTray();
}

async function confirmAbandon(): Promise<void> {
  abandoning.value = true;

  try {
    await draft.abandonUpload();
    confirmOpen.value = false;
  } finally {
    abandoning.value = false;
  }
}

onMounted(() => {
  document.addEventListener("pointerdown", onDocumentPointerDown);
});

onUnmounted(() => {
  document.removeEventListener("pointerdown", onDocumentPointerDown);
});
</script>

<template>
  <div class="contents">
    <UDrawer
      v-model:open="draft.trayOpen"
      direction="bottom"
      :overlay="false"
      :modal="false"
      :handle="false"
      :dismissible="false"
      :ui="trayUi"
    >
      <template #content>
        <div
          ref="trayContent"
          class="flex max-h-[35dvh] flex-col border-t border-default bg-elevated pb-[env(safe-area-inset-bottom)] text-default md:max-h-[50dvh] md:pb-0"
        >
          <div class="flex h-[46px] shrink-0 items-center gap-3.5 px-5">
            <p class="min-w-0 truncate text-[13px] font-semibold text-highlighted">
              Uploading {{ draft.doneCount }} of {{ draft.uploadTotal }} to {{ draft.name }}
            </p>
            <div class="h-1 min-w-16 flex-1 overflow-hidden rounded-full bg-accented">
              <div
                class="h-full bg-inverted transition-[width] duration-300"
                :style="{ width: `${draft.overallPercent}%` }"
              />
            </div>
            <UButton
              color="error"
              size="xs"
              label="Cancel all"
              class="rounded-chrome"
              @click="confirmOpen = true"
            />
            <button
              type="button"
              class="hidden size-8 shrink-0 items-center justify-center rounded-chrome md:flex text-muted hover:bg-accented hover:text-highlighted"
              aria-label="Close uploads"
              @click="draft.hideTray()"
            >
              <UIcon name="i-lucide-x" class="size-4" />
            </button>
            <button
              type="button"
              class="flex size-8 shrink-0 items-center justify-center rounded-chrome text-muted hover:bg-accented hover:text-highlighted"
              :aria-label="draft.trayCollapsed ? 'Expand uploads' : 'Collapse uploads'"
              @click="draft.toggleTrayCollapsed()"
            >
              <UIcon
                :name="draft.trayCollapsed ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
                class="size-4"
              />
            </button>
          </div>
          <div
            class="tray-collapse grid min-h-0 transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            :class="draft.trayCollapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'"
          >
            <div class="flex min-h-0 flex-col overflow-hidden">
              <p v-if="draft.uploadError" class="px-5 pb-2 text-xs text-error">
                {{ draft.uploadError }}
              </p>
              <div class="no-scrollbar min-h-0 overflow-y-auto">
                <TransitionGroup tag="div" name="tray-row" class="relative">
                  <div
                    v-for="asset in trayAssets"
                    :key="asset.id"
                    class="tray-row relative flex h-[42px] items-center gap-3.5 px-5"
                    :class="{ 'is-active': rowIsActive(asset) }"
                  >
                    <UIcon
                      :name="rowIcon(asset)"
                      class="size-4 shrink-0"
                      :class="[
                        asset.failed
                          ? 'text-error'
                          : asset.percent >= 100
                            ? 'text-success'
                            : 'text-muted',
                        rowIsActive(asset) ? 'animate-spin' : '',
                      ]"
                    />
                    <span class="min-w-0 flex-1 truncate text-[13px] text-highlighted">
                      {{ asset.name }}
                    </span>
                    <span class="w-14 shrink-0 text-end text-xs text-dimmed tabular-nums">
                      {{ rowStatus(asset) }}
                    </span>
                    <button
                      v-if="asset.failed"
                      type="button"
                      class="h-7 shrink-0 rounded-chrome bg-accented px-2.5 text-xs font-medium text-highlighted disabled:opacity-40"
                      :disabled="!draft.retryReady || draft.retryingAssetId !== null"
                      @click="draft.retryAsset(asset.id)"
                    >
                      Retry
                    </button>
                    <button
                      v-else
                      type="button"
                      class="h-7 shrink-0 rounded-chrome bg-accented px-2.5 text-xs font-medium text-highlighted"
                      @click="draft.cancelAsset(asset.id)"
                    >
                      Cancel
                    </button>
                    <span
                      v-if="rowIsActive(asset)"
                      aria-hidden="true"
                      class="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 bg-hairline"
                    >
                      <span
                        class="block h-full bg-link motion-safe:transition-[width] motion-safe:duration-300"
                        :style="{ width: `${asset.percent}%` }"
                      />
                    </span>
                  </div>
                </TransitionGroup>
              </div>
            </div>
          </div>
        </div>
      </template>
    </UDrawer>

    <div
      v-if="toastVisible"
      class="fixed right-6 bottom-6 z-[80] flex w-[min(420px,calc(100vw-2rem))] items-center gap-3 rounded-control bg-elevated px-3.5 py-2.5 text-default shadow-[0_16px_40px_rgba(0,0,0,0.45)] ring ring-default"
    >
      <UIcon name="i-lucide-upload" class="size-4 shrink-0 text-muted" />
      <span class="min-w-0 flex-1 truncate text-sm text-muted">{{ toastLabel }}</span>
      <span class="h-1 w-24 shrink-0 overflow-hidden rounded-full bg-accented">
        <span
          class="block h-full bg-inverted transition-[width] duration-300"
          :style="{ width: `${draft.overallPercent}%` }"
        />
      </span>
      <button
        type="button"
        class="h-7 shrink-0 rounded-chrome bg-accented px-2.5 text-xs font-semibold text-highlighted"
        @click="draft.showTray()"
      >
        Show
      </button>
      <button
        type="button"
        class="flex size-8 shrink-0 items-center justify-center rounded-chrome text-muted hover:bg-accented hover:text-highlighted"
        aria-label="Dismiss upload progress"
        @click="draft.dismissTrayToast()"
      >
        <UIcon name="i-lucide-x" class="size-4" />
      </button>
    </div>

    <UModal
      v-model:open="confirmOpen"
      title="Cancel this project?"
      description="This stops every upload and deletes the project."
      :dismissible="!abandoning"
    >
      <template #footer>
        <UButton
          color="neutral"
          variant="ghost"
          label="Keep uploading"
          class="rounded-control"
          :disabled="abandoning"
          @click="confirmOpen = false"
        />
        <UButton
          color="error"
          label="Cancel project"
          class="rounded-control"
          :loading="abandoning"
          @click="confirmAbandon"
        />
      </template>
    </UModal>
  </div>
</template>

<style scoped>
.tray-row {
  border: 1px solid transparent;
  border-bottom-color: var(--ui-border);
  background-color: transparent;
  transition:
    background-color 200ms ease,
    border-color 200ms ease;
}

.light .tray-row:hover,
.light .tray-row.is-active {
  border-color: var(--ui-border-accented);
  background-color: var(--ui-bg-accented);
}

.dark .tray-row:hover,
.dark .tray-row.is-active {
  border-color: var(--av-subtle);
  background-color: #1b1b22;
}

.tray-row-move {
  transition: transform 280ms cubic-bezier(0.16, 1, 0.3, 1);
}

.tray-row-leave-active {
  position: absolute;
  z-index: 1;
  width: 100%;
  pointer-events: none;
  transition: opacity 220ms ease;
}

.tray-row-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .tray-collapse,
  .tray-row,
  .tray-row-move,
  .tray-row-leave-active {
    transition: none;
  }
}
</style>
