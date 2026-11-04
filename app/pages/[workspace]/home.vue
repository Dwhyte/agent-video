<script setup lang="ts">
import type { AppTopBar, AppTopBarTab } from "~/composables/useAppChrome";
import { useStudioProjects } from "~/features/studio/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const { data: projects } = useStudioProjects();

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
</script>

<template>
  <div class="min-h-0 flex-1" />
</template>
