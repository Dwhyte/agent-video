<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppActionButton from "~/components/AppActionButton.vue";
import ReelFilterChips from "~/components/reels/ReelFilterChips.vue";
import ReelList from "~/components/reels/ReelList.vue";
import ReelPosterGrid from "~/components/reels/ReelPosterGrid.vue";
import ReelProjectsPanel from "~/components/reels/ReelProjectsPanel.vue";
import AppHeaderQueueActions from "~/components/shell/AppHeaderQueueActions.vue";
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useSnackbar } from "~/composables/useSnackbar";
import { reelFilterHaystack, reelIsActive, reelMatchesStatusFilter } from "~/lib/reel-labels";
import { groupReelsForScope } from "~/lib/reel-list-groups";
import { usePageViewStore } from "~/stores/pageView";
import { useRealtimeStore } from "~/stores/realtime";
import { useWorkspaceRunsStore } from "~/stores/workspaceRuns";
import type { ReelSummary } from "~/types/reel";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "stack",
  appHeaderBackTo: "/",
  appHeaderLayout: "breadcrumbs",
  appHeaderHideDefaults: true,
  appHeaderBottomBorder: true,
});

type ProjectOption = {
  id: string;
  name: string;
  isSystem: boolean;
};

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const { $trpc } = useNuxtApp();
const {
  openUploadDialog,
  setDestinationProjectId,
  consumeLastCreatedProjectId,
} = useCreateSheet();
const { tick: reelsRefreshTick } = useReelsRefresh();
const { setAppHeader, resetAppHeader } = useAppHeaderContext();
const { showSnackbar } = useSnackbar();
const pageView = usePageViewStore();
const workspaceRuns = useWorkspaceRunsStore();
const realtime = useRealtimeStore();

const reels = ref<ReelSummary[]>([]);
const projects = ref<ProjectOption[]>([]);
const isLoading = ref(true);
const filterQuery = ref("");
const statusFilter = ref<string | null>(null);
const selectedProjectId = ref<string | null>(null);
const startingRunIds = ref<Set<string>>(new Set());

const viewMode = computed({
  get: () => pageView.viewFor("reels"),
  set: (view) => pageView.setView("reels", view),
});

const mergedReels = computed(() => workspaceRuns.mergeReels(reels.value));

const scopedReels = computed(() => {
  if (selectedProjectId.value === null) {
    return mergedReels.value;
  }

  return mergedReels.value.filter(
    (reel) => reel.projectId === selectedProjectId.value,
  );
});

const visibleReels = computed(() => {
  const needle = filterQuery.value.trim().toLowerCase();

  return scopedReels.value
    .filter((reel) => reelMatchesStatusFilter(reel, statusFilter.value))
    .filter((reel) => {
      if (needle === "") {
        return true;
      }

      return reelFilterHaystack(reel).includes(needle);
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
});

const reelGroups = computed(() =>
  groupReelsForScope(visibleReels.value, selectedProjectId.value),
);

const selectedProject = computed(() =>
  projects.value.find((project) => project.id === selectedProjectId.value),
);

const mobileProjectItems = computed(() => [
  { title: "All reels", value: null },
  ...projects.value.map((project) => ({
    title: project.name,
    value: project.id,
  })),
]);

const emptyMessage = computed(() => {
  if (reels.value.length === 0) {
    return "No reels yet";
  }

  if (scopedReels.value.length === 0) {
    return "No reels in this project";
  }

  return "No matching reels";
});

function updateHeaderBreadcrumb(): void {
  const runningCount = scopedReels.value.filter((reel) =>
    reelIsActive(reel),
  ).length;
  const running = runningCount > 0 ? runningCount : undefined;
  const label =
    selectedProjectId.value === null
      ? "All reels"
      : (selectedProject.value?.name ?? "Project");

  setAppHeader({
    breadcrumbs: [{ label, runningCount: running }],
  });
}

watch(
  [scopedReels, selectedProjectId, () => selectedProject.value?.name],
  () => {
    updateHeaderBreadcrumb();
  },
  { immediate: true },
);

watch(
  selectedProjectId,
  (projectId) => {
    setDestinationProjectId(projectId);
  },
  { immediate: true },
);

async function loadProjects(): Promise<void> {
  projects.value = await $trpc.projects.list.query();
}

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

async function loadPageData(options?: { silent?: boolean }): Promise<void> {
  await Promise.all([loadReels(options), loadProjects()]);
}

function applyLastCreatedProject(): void {
  const createdId = consumeLastCreatedProjectId();

  if (createdId) {
    selectedProjectId.value = createdId;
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

onMounted(async () => {
  await loadPageData();
  applyLastCreatedProject();
});

watch(reelsRefreshTick, async () => {
  await loadPageData({ silent: true });
  applyLastCreatedProject();
});

onBeforeUnmount(() => {
  resetAppHeader();

  if (pollTimer) {
    clearInterval(pollTimer);
  }
});

function handleNewReel(): void {
  setDestinationProjectId(selectedProjectId.value);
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
    <Teleport v-if="isDesktop" defer to="#app-header-actions">
      <div class="flex min-w-0 w-full items-center gap-4">
        <ReelFilterChips
          v-model="statusFilter"
          class="min-w-0 flex-1"
          :reels="scopedReels"
        />
        <div class="flex shrink-0 items-center gap-1.5">
          <AppHeaderQueueActions
            v-model:query="filterQuery"
            v-model:view="viewMode"
          />
          <v-btn
            variant="tonal"
            rounded="lg"
            color="primary"
            density="comfortable"
            aria-label="New reel"
            @click="handleNewReel"
          >
            <!-- <template #append>
              <v-icon icon="lucide:plus" size="18" />
            </template> -->
            New reel
          </v-btn>
        </div>
      </div>
    </Teleport>

    <ReelProjectsPanel
      :projects="projects"
      :reels="mergedReels"
      :selected-project-id="selectedProjectId"
      @select="selectedProjectId = $event"
    />

    <div v-if="!isDesktop" class="flex flex-col gap-3 px-4 pt-3">
      <v-select
        :model-value="selectedProjectId"
        :items="mobileProjectItems"
        item-title="title"
        item-value="value"
        label="Project"
        variant="outlined"
        density="compact"
        hide-details
        rounded="lg"
        @update:model-value="selectedProjectId = $event"
      />
      <div class="flex justify-end">
        <AppActionButton
          :block="false"
          prepend-icon="lucide:plus"
          @click="handleNewReel"
        >
          New reel
        </AppActionButton>
      </div>
    </div>

    <div v-if="isLoading" class="flex flex-1 items-center justify-center py-16">
      <v-progress-circular indeterminate color="primary" size="32" />
    </div>

    <div
      v-else
      class="flex w-full flex-1 flex-col gap-4 px-4 py-4 md:px-6 md:py-6"
    >
      <ReelFilterChips
        v-if="!isDesktop"
        v-model="statusFilter"
        :reels="scopedReels"
      />
      <p
        class="text-muted-foreground text-[11px] font-medium tracking-wide uppercase"
      >
        Newest first
      </p>

      <ReelList
        v-if="viewMode === 'list'"
        :groups="reelGroups"
        :empty-message="emptyMessage"
        :starting-run-ids="startingRunIds"
        @run="startRun"
        @run-signature="startRun"
        @open="handleOpenReel"
      />

      <Transition v-else name="reel-grid-empty" mode="out-in">
        <p
          v-if="reelGroups.length === 0"
          key="empty"
          class="text-muted-foreground py-10 text-center text-sm"
        >
          {{ emptyMessage }}
        </p>

        <TransitionGroup
          v-else
          key="groups"
          name="reel-grid-group"
          tag="div"
          class="flex flex-col gap-6"
        >
          <section v-for="group in reelGroups" :key="group.key">
            <div class="mb-2 flex items-center gap-3">
              <h2
                class="text-muted-foreground shrink-0 text-[11px] font-semibold tracking-wide uppercase"
              >
                {{ group.label }}
                <span class="tabular-nums">{{ group.count }}</span>
              </h2>
              <div class="bg-border h-px min-w-0 flex-1" aria-hidden="true" />
            </div>
            <ReelPosterGrid
              :reels="group.reels"
              :starting-run-ids="startingRunIds"
              @run="startRun"
            />
          </section>
        </TransitionGroup>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.reel-grid-empty-enter-active,
.reel-grid-empty-leave-active,
.reel-grid-group-enter-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.reel-grid-group-leave-active {
  transition:
    opacity 120ms ease,
    transform 120ms ease;
}

.reel-grid-empty-enter-from,
.reel-grid-empty-leave-to,
.reel-grid-group-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.reel-grid-group-leave-to {
  opacity: 0;
  transform: scale(0.98);
}

.reel-grid-group-move {
  transition: transform 180ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .reel-grid-empty-enter-active,
  .reel-grid-empty-leave-active,
  .reel-grid-group-enter-active,
  .reel-grid-group-leave-active,
  .reel-grid-group-move {
    transition: none;
  }
}
</style>
