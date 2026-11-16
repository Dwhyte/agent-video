<script setup lang="ts">
import type { AppTopBar } from "~/composables/useAppChrome";
import HomeProjectGrid, { type HomeCard } from "~/components/home/HomeProjectGrid.vue";
import { useMe } from "~/features/auth/queries";
import { useStudioProjects } from "~/features/studio/queries";
import { homeStatus, relativeUpdated, useSeenResults, type HomeTabId } from "~/features/studio/homeStatus";
import { workspaceProject } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();
const workspace = computed(() => String(route.params.workspace ?? ""));
const { data: projects } = useStudioProjects();
const { data: user } = useMe();
const { activeTab: tab, projectView, projectQuery, projectSort } = useAppChrome();
const { seen, hydrate, markSeen } = useSeenResults();

onMounted(hydrate);

const greeting = computed(() => {
  const hour = new Date().getHours();
  const part = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const first = user.value?.name?.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
});

const rows = computed(() =>
  (projects.value ?? []).map((project) => ({ project, status: homeStatus(project, seen.value[project.id]) })),
);

const tabs = computed(() => [
  { id: "all" as const, label: "All", count: rows.value.length },
  { id: "needs-you" as const, label: "Needs you", count: rows.value.filter((row) => row.status.bucket === "needs-you").length },
  { id: "with-agent" as const, label: "With agent", count: rows.value.filter((row) => row.status.bucket === "with-agent").length },
  // Evie doesn't record posting yet, so Posted stays empty until it does.
  { id: "posted" as const, label: "Posted", count: 0 },
]);

const topBar = computed<AppTopBar>(() => ({
  kind: "title",
  label: "Projects",
  tabs: tabs.value,
  tools: ["filter", "sort", "view", "new-project"],
}));

usePageTopBar(topBar);

const emptyLabels: Record<HomeTabId, string> = {
  all: "No projects yet",
  "needs-you": "Nothing needs you right now",
  "with-agent": "Nothing is with an agent",
  posted: "Nothing posted yet",
};

const cards = computed<HomeCard[]>(() => {
  const query = projectQuery.value.trim().toLowerCase();

  return rows.value
    .filter((row) => (tab.value === "all" ? true : tab.value === "posted" ? false : row.status.bucket === tab.value))
    .filter((row) => query === "" || row.project.name.toLowerCase().includes(query))
    .sort((left, right) =>
      projectSort.value === "name"
        ? left.project.name.localeCompare(right.project.name)
        : new Date(right.project.updatedAt).getTime() - new Date(left.project.updatedAt).getTime(),
    )
    .map(({ project, status }) => ({
      id: project.id,
      href: workspaceProject(workspace.value, project.id),
      name: project.name,
      coverUrl: project.coverUrl,
      updated: relativeUpdated(project.updatedAt),
      status,
    }));
});

const emptyLabel = computed(() =>
  projectQuery.value.trim() !== "" && rows.value.length > 0 ? "No projects match" : emptyLabels[tab.value],
);

function rememberSeen(projectId: string): void {
  const resultTakeId = projects.value?.find((project) => project.id === projectId)?.round?.resultTakeId;

  if (resultTakeId) {
    markSeen(projectId, resultTakeId);
  }
}
</script>

<template>
  <div class="flex w-full flex-col gap-8 px-4 pt-6 pb-10 md:px-10 md:pt-8">
    <h1 class="truncate text-xl font-semibold text-fg">{{ greeting }}</h1>

    <section class="flex flex-col gap-4">
      <!-- From md up the tabs live in the top bar. -->
      <div role="tablist" aria-label="Filter projects" class="-mx-1 flex items-center gap-1 overflow-x-auto px-1 md:hidden">
        <button
          v-for="item in tabs"
          :key="item.id"
          type="button"
          role="tab"
          :aria-selected="tab === item.id"
          class="flex h-[30px] shrink-0 items-center gap-1.5 rounded-chrome px-2.5 text-[13px] font-medium transition-colors"
          :class="tab === item.id ? 'bg-subtle text-fg' : 'text-fg-3 hover:bg-raised hover:text-fg'"
          @click="tab = item.id"
        >
          {{ item.label }}
          <span class="text-xs text-fg-4">{{ item.count }}</span>
        </button>
      </div>

      <HomeProjectGrid :cards="cards" :view="projectView" :empty-label="emptyLabel" @open="rememberSeen($event.id)" />
    </section>
  </div>
</template>
