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

const allReelsCount = computed(() => props.reels.length);

const allReelsWorking = computed(() =>
  props.reels.some((reel) => reelIsActive(reel)),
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
  return active
    ? "bg-muted text-foreground font-medium"
    : "text-muted-foreground";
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
        :active="false"
        :class="itemClass(selectedProjectId === null)"
        @click="selectAll"
      >
        <v-list-item-title class="text-[13px]">All reels</v-list-item-title>
        <template #append>
          <span class="flex items-center gap-1.5">
            <span
              v-if="allReelsWorking"
              class="bg-primary size-1.5 shrink-0 animate-pulse rounded-full"
              aria-hidden="true"
            />
            <span class="text-muted-foreground text-xs tabular-nums">{{
              allReelsCount
            }}</span>
          </span>
        </template>
      </v-list-item>

      <v-list-item
        v-for="project in projects"
        :key="project.id"
        rounded="lg"
        :active="false"
        :class="itemClass(selectedProjectId === project.id)"
        @click="selectProject(project.id)"
      >
        <v-list-item-title class="truncate text-[13px]">{{
          project.name
        }}</v-list-item-title>
        <template #append>
          <span class="flex items-center gap-1.5">
            <span
              v-if="projectIsWorking(project.id)"
              class="bg-primary size-1.5 shrink-0 animate-pulse rounded-full"
              aria-hidden="true"
            />
            <span class="text-muted-foreground text-xs tabular-nums">{{
              projectReelCount(project.id)
            }}</span>
          </span>
        </template>
      </v-list-item>
    </v-list>

    <template #append>
      <div class="border-border border-t p-3">
        <v-btn
          variant="outlined"
          rounded="lg"
          block
          size="small"
          class="text-muted-foreground"
          prepend-icon="lucide:plus"
          @click="handleNewProject"
        >
          New project
        </v-btn>
      </div>
    </template>
  </v-navigation-drawer>
</template>

<style scoped>
@media (prefers-reduced-motion: reduce) {
  .animate-pulse {
    animation: none;
  }
}
</style>
