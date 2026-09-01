<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppActionButton from "~/components/AppActionButton.vue";
import ReelLibraryFilters from "~/components/reels/ReelLibraryFilters.vue";
import ReelList from "~/components/reels/ReelList.vue";
import ReelPosterGrid from "~/components/reels/ReelPosterGrid.vue";
import AppHeaderQueueActions from "~/components/shell/AppHeaderQueueActions.vue";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useFirstName } from "~/composables/useFirstName";
import { useGreeting } from "~/composables/useGreeting";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useSnackbar } from "~/composables/useSnackbar";
import { useMe } from "~/features/auth/queries";
import {
  compareReelsForSort,
  reelFilterHaystack,
  reelMatchesSignatureFilter,
  reelMatchesStatusFilter,
  reelMatchesTagFilter,
  type ReelSortDirection,
  type ReelSortField,
} from "~/lib/reel-labels";
import { usePageViewStore } from "~/stores/pageView";
import { useRealtimeStore } from "~/stores/realtime";
import { useWorkspaceRunsStore } from "~/stores/workspaceRuns";
import type { ReelSummary } from "~/types/reel";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  hideAppHeader: true,
});

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const { $trpc } = useNuxtApp();
const { data: user } = useMe();
const firstName = useFirstName(user);
const { greeting, greetingIcon, greetingColor } = useGreeting();
const { openUploadDialog } = useCreateSheet();
const { tick: reelsRefreshTick } = useReelsRefresh();
const { filterRowOpen, resetAppHeader } = useAppHeaderContext();
const { showSnackbar } = useSnackbar();
const pageView = usePageViewStore();
const workspaceRuns = useWorkspaceRunsStore();
const realtime = useRealtimeStore();

const reels = ref<ReelSummary[]>([]);
const isLoading = ref(true);
const filterQuery = ref("");
const statusFilter = ref<string | null>(null);
const tagFilter = ref<string | null>(null);
const signatureFilter = ref<string | null>(null);
const sortField = ref<ReelSortField>("updatedAt");
const sortDirection = ref<ReelSortDirection>("desc");
const mobileFilterOpen = ref(false);
const startingRunIds = ref<Set<string>>(new Set());

const viewMode = computed({
  get: () => pageView.viewFor("reels"),
  set: (view) => pageView.setView("reels", view),
});

const mergedReels = computed(() => workspaceRuns.mergeReels(reels.value));

const visibleReels = computed(() => {
  const needle = filterQuery.value.trim().toLowerCase();

  return mergedReels.value
    .filter((reel) => reelMatchesStatusFilter(reel, statusFilter.value))
    .filter((reel) => reelMatchesTagFilter(reel, tagFilter.value))
    .filter((reel) =>
      reelMatchesSignatureFilter(reel, signatureFilter.value),
    )
    .filter((reel) => {
      if (needle === "") {
        return true;
      }

      return reelFilterHaystack(reel).includes(needle);
    })
    .sort((left, right) =>
      compareReelsForSort(
        left,
        right,
        sortField.value,
        sortDirection.value,
      ),
    );
});

const emptyMessage = computed(() => {
  if (reels.value.length === 0) {
    return "No reels yet";
  }

  return "No matching reels";
});

function reusePosterUrls(
  next: ReelSummary[],
  previous: ReelSummary[],
): ReelSummary[] {
  if (previous.length === 0) {
    return next;
  }

  const byId = new Map(previous.map((reel) => [reel.id, reel]));

  return next.map((reel) => {
    const existing = byId.get(reel.id);

    if (
      existing?.mediaUrl &&
      existing.latestVersionNumber === reel.latestVersionNumber
    ) {
      return {
        ...reel,
        mediaUrl: existing.mediaUrl,
        mediaMimeType: reel.mediaMimeType ?? existing.mediaMimeType,
      };
    }

    return reel;
  });
}

async function loadReels(options?: { silent?: boolean }): Promise<void> {
  if (!options?.silent) {
    isLoading.value = true;
  }

  try {
    const next = await $trpc.reels.list.query();
    reels.value = reusePosterUrls(next, reels.value);
  } finally {
    if (!options?.silent) {
      isLoading.value = false;
    }
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

watch(
  () => realtime.connectionStatus,
  (status) => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    if (status === "disconnected") {
      pollTimer = setInterval(() => {
        void loadReels({ silent: true });
      }, 15_000);
    }
  },
  { immediate: true },
);

onMounted(() => {
  void loadReels();
});

watch(reelsRefreshTick, () => {
  void loadReels({ silent: true });
});

onBeforeUnmount(() => {
  resetAppHeader();

  if (pollTimer) {
    clearInterval(pollTimer);
  }
});

function handleNewReel(): void {
  openUploadDialog();
}

function handleOpenReel(reelId: string): void {
  void navigateTo(`/reels/${reelId}`);
}

async function startRun(reelId: string): Promise<void> {
  if (startingRunIds.value.has(reelId)) {
    return;
  }

  startingRunIds.value = new Set([...startingRunIds.value, reelId]);

  try {
    await $trpc.reels.startFirstPass.mutate({ reelId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not start the run.";
    showSnackbar(message, "error");
  } finally {
    const next = new Set(startingRunIds.value);
    next.delete(reelId);
    startingRunIds.value = next;
  }
}
</script>

<template>
  <div class="flex min-h-full flex-1 flex-col">
    <div v-if="!isDesktop" class="flex flex-col gap-3 px-4 pt-3">
      <div class="flex items-center justify-end gap-2">
        <v-btn
          icon
          variant="tonal"
          rounded="lg"
          density="comfortable"
          class="reels-mobile-filter-toggle shrink-0"
          :class="{ 'reels-mobile-filter-toggle--active': mobileFilterOpen }"
          aria-label="Filter reels"
          :aria-expanded="mobileFilterOpen"
          @click="mobileFilterOpen = !mobileFilterOpen"
        >
          <v-icon icon="lucide:list-filter" size="18" />
        </v-btn>
        <AppActionButton
          :block="false"
          prepend-icon="lucide:plus"
          @click="handleNewReel"
        >
          New reel
        </AppActionButton>
      </div>

      <div
        class="reels-filter-row"
        :class="{ 'reels-filter-row--open': mobileFilterOpen }"
      >
        <div class="reels-filter-row__inner min-h-0 overflow-hidden">
          <ReelLibraryFilters
            v-model:status="statusFilter"
            v-model:tag="tagFilter"
            v-model:signature="signatureFilter"
            v-model:sort-field="sortField"
            v-model:sort-direction="sortDirection"
            :reels="mergedReels"
          />
        </div>
      </div>
    </div>

    <div class="flex w-full flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-6">
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <h1 class="app-page-title flex min-w-0 items-center gap-2.5">
            <v-icon :icon="greetingIcon" :class="greetingColor" size="28" />
            <span class="truncate">{{ greeting }}, {{ firstName }}</span>
          </h1>

          <div v-if="isDesktop" class="flex shrink-0 items-center gap-1.5">
            <AppHeaderQueueActions
              v-model:query="filterQuery"
              v-model:view="viewMode"
              show-filter-button
            />
            <v-btn
              variant="tonal"
              rounded="lg"
              color="primary"
              density="comfortable"
              aria-label="New reel"
              @click="handleNewReel"
            >
              New reel
            </v-btn>
          </div>
        </div>

        <div
          v-if="isDesktop"
          class="reels-filter-row"
          :class="{ 'reels-filter-row--open': filterRowOpen }"
        >
          <div class="reels-filter-row__inner min-h-0 overflow-hidden">
            <ReelLibraryFilters
              v-model:status="statusFilter"
              v-model:tag="tagFilter"
              v-model:signature="signatureFilter"
              v-model:sort-field="sortField"
              v-model:sort-direction="sortDirection"
              :reels="mergedReels"
            />
          </div>
        </div>
      </div>

      <div v-if="isLoading" class="flex flex-1 items-center justify-center py-16">
        <v-progress-circular indeterminate color="primary" size="32" />
      </div>

      <ReelList
        v-else-if="viewMode === 'list'"
        :reels="visibleReels"
        :empty-message="emptyMessage"
        :starting-run-ids="startingRunIds"
        @run="startRun"
        @run-signature="startRun"
        @open="handleOpenReel"
      />

      <Transition v-else name="reel-grid-empty" mode="out-in">
        <p
          v-if="visibleReels.length === 0"
          key="empty"
          class="text-muted-foreground py-10 text-center text-sm"
        >
          {{ emptyMessage }}
        </p>

        <ReelPosterGrid
          v-else
          key="grid"
          :reels="visibleReels"
          :starting-run-ids="startingRunIds"
          @run="startRun"
        />
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.reel-grid-empty-enter-active,
.reel-grid-empty-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.reel-grid-empty-enter-from,
.reel-grid-empty-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.reels-mobile-filter-toggle {
  color: var(--muted-foreground);
}

.reels-mobile-filter-toggle--active {
  background-color: var(--foreground) !important;
  color: var(--background) !important;
}

.reels-mobile-filter-toggle--active :deep(.v-btn__overlay) {
  opacity: 0;
}

.reels-filter-row {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 180ms ease;
}

.reels-filter-row--open {
  grid-template-rows: 1fr;
}

@media (prefers-reduced-motion: reduce) {
  .reel-grid-empty-enter-active,
  .reel-grid-empty-leave-active,
  .reels-filter-row {
    transition: none;
  }
}
</style>
