<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppActionButton from "~/components/AppActionButton.vue";
import ReelLibraryFilters from "~/components/reels/ReelLibraryFilters.vue";
import ReelList from "~/components/reels/ReelList.vue";
import ReelPosterGrid from "~/components/reels/ReelPosterGrid.vue";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useFirstName } from "~/composables/useFirstName";
import { useGreeting } from "~/composables/useGreeting";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useSnackbar } from "~/composables/useSnackbar";
import { useMe } from "~/features/auth/queries";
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
  hideAppHeader: true,
});

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const { $trpc } = useNuxtApp();
const { data: user } = useMe();
const firstName = useFirstName(user);
const { greeting, greetingIcon, greetingColor } = useGreeting();
const { openUploadDialog } = useCreateSheet();
const { notifyReelsChanged } = useReelsRefresh();
const { showSnackbar } = useSnackbar();
const pageView = usePageViewStore();
const workspaceRuns = useWorkspaceRunsStore();
const realtime = useRealtimeStore();

const { data: reelsData, isPending, refetch: refetchReels } = useReelsList();
const reels = computed(() => reelsData.value ?? []);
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
</script>

<template>
  <div class="flex min-h-full flex-1 flex-col">
    <div class="app-page-shell flex flex-1 flex-col gap-6 pt-8 md:pt-12">
      <div class="flex flex-col gap-4">
        <div class="flex items-center justify-between gap-3">
          <h1
            class="app-page-title font-bold flex min-w-0 items-center gap-2.5"
          >
            My Library
          </h1>

          <div class="flex shrink-0 items-center gap-1.5">
            <v-btn
              v-if="isDesktop"
              variant="flat"
              rounded="lg"
              color="primary"
              density="compact"
              height="32"
              aria-label="New reel"
              @click="handleNewReel"
              prepend-icon="lucide:plus"
            >
              New reel
            </v-btn>
            <AppActionButton
              v-else
              :block="false"
              prepend-icon="lucide:plus"
              variant="tonal"
              @click="handleNewReel"
            >
              New reel
            </AppActionButton>
          </div>
        </div>

        <ReelLibraryFilters
          v-model:status="statusFilter"
          v-model:tag="tagFilter"
          v-model:sort-field="sortField"
          v-model:sort-direction="sortDirection"
          v-model:view="viewMode"
          :reels="mergedReels"
        />
      </div>

      <div
        v-if="isPending"
        class="flex flex-1 items-center justify-center py-16"
      >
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

@media (prefers-reduced-motion: reduce) {
  .reel-grid-empty-enter-active,
  .reel-grid-empty-leave-active {
    transition: none;
  }
}
</style>
