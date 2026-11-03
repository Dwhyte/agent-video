<script setup lang="ts">
import type { AppTopBar } from "~/composables/useAppChrome";
import { useStudioProjects } from "~/features/studio/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
});

const { data: projects } = useStudioProjects();

const topBar = computed<AppTopBar>(() => ({
  kind: "title",
  label: "Projects",
  count: projects.value?.length ?? 0,
  tools: ["filter", "sort", "view", "new-project"],
}));

usePageTopBar(topBar);
</script>

<template>
  <div class="min-h-0 flex-1" />
</template>
