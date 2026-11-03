<script setup lang="ts">
import type { AppTopBar, AppTopBarTitleTool } from "~/composables/useAppChrome";

const props = defineProps<{
  topBar: Extract<AppTopBar, { kind: "title" }>;
}>();

const { openNewProject } = useAppChrome();

const tools = computed(() => new Set<AppTopBarTitleTool>(props.topBar.tools));
</script>

<template>
  <header class="flex min-h-16 shrink-0 items-center justify-between gap-4 border-b border-muted px-6">
    <div class="flex items-center gap-2.5">
      <h1 class="text-base font-semibold">
        {{ topBar.label }}
      </h1>
      <span
        v-if="topBar.count !== undefined"
        class="rounded-md bg-accented px-1.5 py-px text-xs text-muted"
      >
        {{ topBar.count }}
      </span>
    </div>
    <div class="flex items-center gap-2">
      <UInput
        v-if="tools.has('filter')"
        icon="i-tabler-search"
        placeholder="Filter projects"
        aria-label="Filter projects"
        class="w-60"
        readonly
      />
      <UButton
        v-if="tools.has('sort')"
        icon="i-tabler-arrows-sort"
        square
        aria-label="Sort"
      />
      <UButton
        v-if="tools.has('view')"
        trailing-icon="i-tabler-chevron-down"
      >
        Grid
      </UButton>
      <UButton
        v-if="tools.has('new-project')"
        color="primary"
        variant="solid"
        icon="i-tabler-plus"
        @click="openNewProject"
      >
        New project
      </UButton>
    </div>
  </header>
</template>
