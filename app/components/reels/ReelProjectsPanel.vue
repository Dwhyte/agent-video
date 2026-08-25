<script setup lang="ts">
import { useDisplay } from "vuetify";

import { useCreateSheet } from "~/composables/useCreateSheet";
import { reelIsActive } from "~/lib/reel-labels";
import type { ReelSummary } from "~/types/reel";

type ProjectOption = {
  id: string;
  name: string;
  isSystem: boolean;
};

const props = defineProps<{
  projects: ProjectOption[];
  reels: ReelSummary[];
  selectedProjectId: string | null;
}>();

const emit = defineEmits<{
  select: [projectId: string | null];
}>();

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const { openProjectDialog } = useCreateSheet();

const search = ref("");

const allReelsCount = computed(() => props.reels.length);

const allReelsWorking = computed(() =>
  props.reels.some((reel) => reelIsActive(reel)),
);

const filteredProjects = computed(() => {
  const query = search.value.trim().toLowerCase();

  if (query === "") {
    return props.projects;
  }

  return props.projects.filter((project) =>
    project.name.toLowerCase().includes(query),
  );
});

const showNoMatches = computed(
  () =>
    props.projects.length > 0 &&
    search.value.trim() !== "" &&
    filteredProjects.value.length === 0,
);

function projectReelCount(projectId: string): number {
  return props.reels.filter((reel) => reel.projectId === projectId).length;
}

function projectIsWorking(projectId: string): boolean {
  return props.reels.some(
    (reel) => reel.projectId === projectId && reelIsActive(reel),
  );
}

function itemClass(active: boolean): string {
  return [
    "reel-project-item",
    active ? "reel-project-item--active" : "text-muted-foreground",
  ].join(" ");
}

function showWorkingPulse(projectId: string | null): boolean {
  if (projectId === null) {
    return allReelsWorking.value && props.selectedProjectId !== null;
  }

  return (
    projectIsWorking(projectId) && props.selectedProjectId !== projectId
  );
}

function onSearchClear(): void {
  search.value = "";
}

function selectAll(): void {
  emit("select", null);
}

function selectProject(projectId: string): void {
  emit("select", projectId);
}

function handleNewProject(): void {
  openProjectDialog({ stayOnReels: true });
}
</script>

<template>
  <v-navigation-drawer
    v-if="isDesktop"
    permanent
    order="2"
    :width="216"
    class="surface-chrome-sidebar"
  >
    <template #prepend>
      <p
        class="text-muted-foreground px-4 pb-1 pt-4 text-[11px] font-semibold tracking-wide uppercase"
      >
        Projects
      </p>
      <div class="px-3 pb-1" @click.stop>
        <v-text-field
          v-model="search"
          flat
          density="compact"
          variant="plain"
          hide-details
          clearable
          single-line
          @click:clear="onSearchClear"
        >
          <template #prepend-inner>
            <v-icon
              icon="lucide:search"
              size="14"
              class="text-muted-foreground mt-1 shrink-0"
            />
          </template>
          <template #label>
            <span class="text-muted-foreground text-sm">Search projects</span>
          </template>
        </v-text-field>
      </div>
      <v-divider class="mx-2 mb-1" />
    </template>

    <v-list
      density="compact"
      nav
      :lines="false"
      color="on-surface"
      class="px-1"
      aria-label="Projects"
    >
      <v-list-item
        rounded="lg"
        class="reel-project-item reel-project-item--new text-foreground"
        @click="handleNewProject"
      >
        <template #prepend>
          <span
            class="bg-success-soft text-success flex size-5 shrink-0 items-center justify-center rounded-md"
            aria-hidden="true"
          >
            <v-icon icon="lucide:plus" size="14" />
          </span>
        </template>
        <v-list-item-title class="text-[13px] font-medium">
          New project
        </v-list-item-title>
      </v-list-item>

      <v-list-item
        rounded="lg"
        :active="false"
        :class="itemClass(selectedProjectId === null)"
        @click="selectAll"
      >
        <template #prepend>
          <span
            class="flex size-1.5 shrink-0 items-center justify-center"
            aria-hidden="true"
          >
            <span
              v-if="showWorkingPulse(null)"
              class="bg-primary size-1.5 animate-pulse rounded-full"
            />
          </span>
        </template>
        <v-list-item-title class="text-[13px]">All reels</v-list-item-title>
        <template #append>
          <v-icon
            v-if="selectedProjectId === null"
            icon="lucide:check"
            size="13"
            class="text-primary"
          />
          <span v-else class="text-xs tabular-nums opacity-70">{{
            allReelsCount
          }}</span>
        </template>
      </v-list-item>

      <p
        v-if="showNoMatches"
        class="text-muted-foreground px-3 py-2 text-xs"
      >
        No matching projects.
      </p>

      <v-list-item
        v-for="project in filteredProjects"
        :key="project.id"
        rounded="lg"
        :active="false"
        :class="itemClass(selectedProjectId === project.id)"
        @click="selectProject(project.id)"
      >
        <template #prepend>
          <span
            class="flex size-1.5 shrink-0 items-center justify-center"
            aria-hidden="true"
          >
            <span
              v-if="showWorkingPulse(project.id)"
              class="bg-primary size-1.5 animate-pulse rounded-full"
            />
          </span>
        </template>
        <v-list-item-title class="truncate text-[13px]">{{
          project.name
        }}</v-list-item-title>
        <template #append>
          <v-icon
            v-if="selectedProjectId === project.id"
            icon="lucide:check"
            size="13"
            class="text-primary"
          />
          <span v-else class="text-xs tabular-nums opacity-70">{{
            projectReelCount(project.id)
          }}</span>
        </template>
      </v-list-item>
    </v-list>
  </v-navigation-drawer>
</template>

<style scoped>
.reel-project-item :deep(.v-list-item__prepend) {
  width: 10px;
  margin-inline-end: 8px !important;
}

.reel-project-item :deep(.v-list-item__prepend > .v-list-item__spacer) {
  display: none;
}

.reel-project-item--new :deep(.v-list-item__prepend) {
  width: 20px;
  margin-inline-end: 10px !important;
}

.reel-project-item--active {
  background-color: var(--primary-soft) !important;
  font-weight: 500;
}

.reel-project-item--active :deep(.v-list-item-title) {
  color: var(--primary) !important;
}

.reel-project-item--active :deep(.v-btn__overlay) {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .animate-pulse {
    animation: none;
  }
}
</style>
