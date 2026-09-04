<script setup lang="ts">
import { useDisplay } from "vuetify";

import ReelLibraryFilters from "~/components/reels/ReelLibraryFilters.vue";
import ReelList from "~/components/reels/ReelList.vue";
import ReelPosterGrid from "~/components/reels/ReelPosterGrid.vue";
import AppHeaderActions from "~/components/shell/AppHeaderActions.vue";
import NotificationsBell from "~/components/shell/NotificationsBell.vue";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useSnackbar } from "~/composables/useSnackbar";
import { useReelsList } from "~/features/reels/queries";
import {
  compareReelsForSort,
  reelFilterHaystack,
  reelMatchesStatusFilter,
  reelMatchesTagFilter,
  type ReelSortDirection,
  type ReelSortField,
} from "~/lib/reel-labels";
import { usePageViewStore } from "~/stores/pageView";
import { useRealtimeStore } from "~/stores/realtime";
import { useWorkspaceRunsStore } from "~/stores/workspaceRuns";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "hub",
  appSidebarRail: false,
  appHeaderShowTitle: true,
  appHeaderFlush: true,
  appHeaderHideDefaults: true,
  pageTransition: false,
  viewTransition: false,
});

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const { $trpc } = useNuxtApp();
const { setAppHeader, resetAppHeader } = useAppHeaderContext();
const { openUploadDialog } = useCreateSheet();
const { notifyReelsChanged } = useReelsRefresh();
const { showSnackbar } = useSnackbar();
const pageView = usePageViewStore();
const workspaceRuns = useWorkspaceRunsStore();
const realtime = useRealtimeStore();

setAppHeader({ title: "My Library" });

const { data: reelsData, refetch: refetchReels } = useReelsList();
const reels = computed(() => reelsData.value ?? []);
const listReady = computed(() => reelsData.value !== undefined);
const filterQuery = ref("");
const statusFilter = ref<string | null>(null);
const tagFilter = ref<string | null>(null);
const sortField = ref<ReelSortField>("updatedAt");
const sortDirection = ref<ReelSortDirection>("desc");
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
    .filter((reel) => {
      if (needle === "") {
        return true;
      }

      return reelFilterHaystack(reel).includes(needle);
    })
    .sort((left, right) =>
      compareReelsForSort(left, right, sortField.value, sortDirection.value),
    );
});

const emptyMessage = computed(() => {
  if (reels.value.length === 0) {
    return "No reels yet";
  }

  return "No matching reels";
});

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
        void refetchReels();
      }, 15_000);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  if (pollTimer) {
    clearInterval(pollTimer);
  }

  resetAppHeader();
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
    notifyReelsChanged();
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

async function requestDeleteReel(reelId: string): Promise<void> {
  try {
    await $trpc.reels.softDelete.mutate({ reelId });
    notifyReelsChanged();
    showSnackbar("Reel moved to Recently deleted.", "success");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not delete this reel.";
    showSnackbar(message, "error");
  }
}
</script>

<template>
  <div class="flex min-h-full flex-1 flex-col">
    <AppHeaderActions v-if="isDesktop">
      <NotificationsBell />
      <v-btn
        variant="flat"
        rounded="lg"
        color="primary"
        density="compact"
        height="32"
        aria-label="New reel"
        prepend-icon="lucide:plus"
        @click="handleNewReel"
      >
        New reel
      </v-btn>
      <!-- <AppActionButton
        v-else
        :block="false"
        prepend-icon="lucide:plus"
        variant="tonal"
        @click="handleNewReel"
      >
        New reel
      </AppActionButton> -->
    </AppHeaderActions>

    <div class="app-page-shell flex flex-1 flex-col gap-6 pt-4 md:pt-6">
      <div class="flex flex-col gap-4">
        <h1
          v-if="!isDesktop"
          class="app-page-title flex min-w-0 items-center gap-2.5 font-bold"
        >
          My Library
        </h1>

        <ReelLibraryFilters
          v-model:status="statusFilter"
          v-model:tag="tagFilter"
          v-model:sort-field="sortField"
          v-model:sort-direction="sortDirection"
          v-model:view="viewMode"
          :reels="mergedReels"
        />
      </div>

      <ReelList
        v-if="listReady && viewMode === 'list'"
        :reels="visibleReels"
        :empty-message="emptyMessage"
        :starting-run-ids="startingRunIds"
        @run="startRun"
        @run-signature="startRun"
        @open="handleOpenReel"
        @delete="requestDeleteReel"
      />

      <Transition v-else-if="listReady" name="reel-grid-empty" mode="out-in">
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
          @run-signature="startRun"
          @delete="requestDeleteReel"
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

@media (prefers-reduced-motion: reduce) {
  .reel-grid-empty-enter-active,
  .reel-grid-empty-leave-active {
    transition: none;
  }
}
</style>
