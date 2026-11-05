<script setup lang="ts">
import type { AppProjectTabId, AppTopBar, AppTopBarTab } from "~/composables/useAppChrome";
import ProjectBrowser from "~/components/shell/ProjectBrowser.vue";
import { useStudioProjects } from "~/features/studio/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const { data: projects } = useStudioProjects();
const { activeTab, projectView, projectQuery, projectSort } = useAppChrome();

const tabs = computed<AppTopBarTab[]>(() => [
  { id: "all", label: "All", count: projects.value?.length ?? 0 },
  { id: "ready", label: "Ready", count: 0 },
  { id: "with-agent", label: "With agent", count: 0 },
  { id: "shared", label: "Shared", count: 0 },
]);

const topBar = computed<AppTopBar>(() => ({
  kind: "title",
  label: "Projects",
  tabs: tabs.value,
  tools: ["filter", "sort", "view", "new-project"],
}));

usePageTopBar(topBar);

const emptyLabels: Record<AppProjectTabId, string> = {
  all: "No projects yet",
  ready: "Nothing is ready",
  "with-agent": "Nothing is with an agent",
  shared: "Nothing is shared",
};

const visibleProjects = computed(() => {
  if (activeTab.value !== "all") {
    return [];
  }

  const query = projectQuery.value.trim().toLowerCase();
  const rows = (projects.value ?? []).filter((project) =>
    query === "" ? true : project.name.toLowerCase().includes(query),
  );

  return [...rows].sort((left, right) => {
    if (projectSort.value === "name") {
      return left.name.localeCompare(right.name);
    }

    return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
  });
});

const emptyLabel = computed(() => {
  if (activeTab.value === "all" && (projects.value?.length ?? 0) > 0) {
    return "No projects match";
  }

  return emptyLabels[activeTab.value];
});
</script>

<template>
  <ProjectBrowser
    :projects="visibleProjects"
    :view="projectView"
    :empty-label="emptyLabel"
  />
</template>
