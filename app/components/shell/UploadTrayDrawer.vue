<script setup lang="ts">
import { useProjectDraftStore, type DraftAsset } from "~/stores/projectDraft";

const draft = useProjectDraftStore();
const colorMode = useColorMode();
const themeClass = computed(() => (colorMode.value === "light" ? "light" : "dark"));
const trayUi = computed(() => ({
  content: `bg-elevated text-default ${themeClass.value}`,
}));
const confirmOpen = ref(false);
const abandoning = ref(false);
const trayContent = ref<HTMLElement | null>(null);

const trayAssets = computed(() =>
  draft.assets.filter((asset) => {
    if (draft.isAssetCancelled(asset.id)) {
      return false;
    }

    return asset.failed || asset.percent < 100;
  }),
);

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
          class="flex max-h-[50vh] flex-col border-t border-default bg-elevated text-default"
          :class="themeClass"
        >
          <div class="flex h-[46px] items-center gap-3.5 px-5">
            <p class="min-w-0 truncate text-[13px] font-semibold text-highlighted">
              Uploading {{ draft.doneCount }} of {{ draft.uploadTotal }} to {{ draft.name }}
            </p>
            <div class="h-1 min-w-16 flex-1 overflow-hidden rounded-full bg-accented">
              <div
                class="h-full bg-inverted transition-[width] duration-300"
                :style="{ width: `${draft.overallPercent}%` }"
              />
            </div>
            <button
              type="button"
              class="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-accented hover:text-highlighted"
              :aria-label="draft.trayCollapsed ? 'Expand uploads' : 'Collapse uploads'"
              @click="draft.toggleTrayCollapsed()"
            >
              <UIcon
                :name="draft.trayCollapsed ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
                class="size-4"
              />
            </button>
            <UButton
              color="error"
              size="xs"
              label="Cancel all"
              @click="confirmOpen = true"
            />
            <button
              type="button"
              class="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-accented hover:text-highlighted"
              aria-label="Close uploads"
              @click="draft.hideTray()"
            >
              <UIcon name="i-lucide-x" class="size-4" />
            </button>
          </div>
          <div
            class="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
            :class="draft.trayCollapsed ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'"
          >
            <div class="min-h-0 overflow-hidden">
              <p v-if="draft.uploadError" class="px-5 pb-2 text-xs text-error">
                {{ draft.uploadError }}
              </p>
              <div class="no-scrollbar max-h-[calc(50vh-46px)] overflow-y-auto">
                <div
                  v-for="asset in trayAssets"
                  :key="asset.id"
                  class="flex h-[42px] items-center gap-3.5 border-t border-default px-5"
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
                      !asset.failed && asset.percent > 0 && asset.percent < 100
                        ? 'animate-spin'
                        : '',
                    ]"
                  />
                  <span class="w-[220px] max-w-[40%] truncate text-[13px] text-highlighted">
                    {{ asset.name }}
                  </span>
                  <div class="h-[3px] flex-1 overflow-hidden rounded-full bg-accented">
                    <div
                      class="h-full bg-inverted transition-[width] duration-300"
                      :style="{ width: `${asset.percent}%` }"
                    />
                  </div>
                  <span class="w-14 shrink-0 text-end text-xs text-dimmed tabular-nums">
                    {{ rowStatus(asset) }}
                  </span>
                  <button
                    v-if="asset.failed"
                    type="button"
                    class="h-7 shrink-0 rounded-lg bg-accented px-2.5 text-xs font-medium text-highlighted disabled:opacity-40"
                    :disabled="!draft.retryReady || draft.retryingAssetId !== null"
                    @click="draft.retryAsset(asset.id)"
                  >
                    Retry
                  </button>
                  <button
                    v-else
                    type="button"
                    class="h-7 shrink-0 rounded-lg bg-accented px-2.5 text-xs font-medium text-highlighted"
                    @click="draft.cancelAsset(asset.id)"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </UDrawer>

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
          :disabled="abandoning"
          @click="confirmOpen = false"
        />
        <UButton
          color="error"
          label="Cancel project"
          :loading="abandoning"
          @click="confirmAbandon"
        />
      </template>
    </UModal>
  </div>
</template>
