<script setup lang="ts">
import { workspaceProject } from "#shared/workspacePaths";
export type ProjectCard = {
  id: string;
  slug: string;
  name: string;
  coverUrl: string | null;
  updatedAt: string | Date;
};

const route = useRoute();

function projectHref(projectId: string): string {
  return workspaceProject(String(route.params.workspace ?? ""), projectId);
}

defineProps<{
  projects: ProjectCard[];
  view: "grid" | "list";
  emptyLabel: string;
}>();

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

function relativeUpdated(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const delta = Date.now() - date.getTime();

  if (delta < minute) {
    return "Just now";
  }

  if (delta < hour) {
    const minutes = Math.floor(delta / minute);
    return minutes === 1 ? "1 min ago" : `${minutes} min ago`;
  }

  if (delta < day) {
    const hours = Math.floor(delta / hour);
    return hours === 1 ? "1h ago" : `${hours}h ago`;
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfDate = new Date(date);
  startOfDate.setHours(0, 0, 0, 0);
  const dayDiff = Math.round((startOfToday.getTime() - startOfDate.getTime()) / day);

  if (dayDiff === 1) {
    return "Yesterday";
  }

  if (dayDiff > 1 && dayDiff < 7) {
    return date.toLocaleDateString(undefined, { weekday: "short" });
  }

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
</script>

<template>
  <p v-if="projects.length === 0" class="px-5 pt-6 text-sm text-muted">
    {{ emptyLabel }}
  </p>

  <div
    v-else-if="view === 'grid'"
    class="grid grid-cols-2 gap-x-4 gap-y-6 px-5 pt-5 pb-6 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-x-5"
  >
    <NuxtLink
      v-for="project in projects"
      :key="project.id"
      :to="projectHref(project.id)"
      class="group flex min-w-0 flex-col gap-2 rounded-[14px] no-underline outline-none"
    >
      <div class="relative aspect-[9/16] overflow-hidden rounded-[14px] bg-[#141414] shadow-[0_0_24px_rgba(0,17,255,0)] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:shadow-[0_0_24px_rgba(0,17,255,0.35)] group-focus-visible:shadow-[0_0_24px_rgba(0,17,255,0.35)]">
        <img
          v-if="project.coverUrl"
          :src="project.coverUrl"
          alt=""
          class="size-full object-cover"
          draggable="false"
        />
        <IconifyIcon
          name="andrsrxn:play"
          class="pointer-events-none absolute top-1/2 left-1/2 size-12 origin-center -translate-x-1/2 -translate-y-1/2 scale-100 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-[scale] duration-500 ease-[cubic-bezier(0.34,1.45,0.64,1)] group-hover:scale-[0.84] group-focus-visible:scale-[0.84] group-hover:[--play-fill:#0011ff] group-hover:[--play-fill-opacity:1] group-focus-visible:[--play-fill:#0011ff] group-focus-visible:[--play-fill-opacity:1]"
        />
        <span class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_transparent] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:shadow-[inset_0_0_0_1px_#0011ff] group-focus-visible:shadow-[inset_0_0_0_1px_#0011ff]" />
      </div>
      <div class="flex min-w-0 flex-col gap-0.5 px-px leading-snug">
        <span class="truncate text-sm font-semibold text-highlighted">{{ project.name }}</span>
        <span class="truncate text-xs text-muted">{{ relativeUpdated(project.updatedAt) }}</span>
      </div>
    </NuxtLink>
  </div>

  <div v-else class="px-5 pt-1 pb-5">
    <div
      class="grid h-[34px] grid-cols-[minmax(0,2.2fr)_90px_minmax(0,2.4fr)_110px_120px] items-center gap-x-4 border-b border-default text-xs text-muted"
    >
      <span>Project</span>
      <span>Latest</span>
      <span>Status</span>
      <span>People</span>
      <span>Updated</span>
    </div>
    <NuxtLink
      v-for="project in projects"
      :key="project.id"
      :to="projectHref(project.id)"
      class="grid h-[60px] grid-cols-[minmax(0,2.2fr)_90px_minmax(0,2.4fr)_110px_120px] items-center gap-x-4 border-b border-[#161616] no-underline shadow-[inset_0_0_0_1px_transparent] transition-[box-shadow,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] outline-none hover:bg-elevated hover:shadow-[inset_0_0_0_1px_#0011ff] focus-visible:bg-elevated focus-visible:shadow-[inset_0_0_0_1px_#0011ff]"
    >
      <div class="flex min-w-0 items-center gap-3">
        <div class="aspect-[9/16] w-[26px] shrink-0 overflow-hidden rounded-[5px] bg-[#141414]">
          <img
            v-if="project.coverUrl"
            :src="project.coverUrl"
            alt=""
            class="size-full object-cover"
            draggable="false"
          />
        </div>
        <span class="truncate text-[13px] font-semibold text-highlighted">{{ project.name }}</span>
      </div>
      <span />
      <span class="truncate text-[13px] text-muted">{{ relativeUpdated(project.updatedAt) }}</span>
      <span />
      <span class="truncate text-[13px] text-muted">{{ relativeUpdated(project.updatedAt) }}</span>
    </NuxtLink>
  </div>
</template>
