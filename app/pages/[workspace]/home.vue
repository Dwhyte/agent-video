<script setup lang="ts">
import type { AppTopBar } from "~/composables/useAppChrome";
import HomeProjectGrid, { type HomeCard } from "~/components/home/HomeProjectGrid.vue";
import { useMe } from "~/features/auth/queries";
import { useStudioProjects } from "~/features/studio/queries";
import { homeStatus, relativeUpdated, useSeenResults, type HomeTabId } from "~/features/studio/homeStatus";
import { workspaceProject, workspaceSettingsTab } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();
const workspace = computed(() => String(route.params.workspace ?? ""));
const { data: projects } = useStudioProjects();
const { data: user } = useMe();
const { activeTab: tab, projectView, projectQuery, projectSort, searchOpen, needsYouOpen, createOpen } = useAppChrome();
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
      version: project.versionLabel,
      updated: relativeUpdated(project.updatedAt),
      status,
    }));
});

const emptyLabel = computed(() =>
  projectQuery.value.trim() !== "" && rows.value.length > 0 ? "No projects match" : emptyLabels[tab.value],
);

// Phone header (04): bell with a dot while something needs you, then your initial.
const initial = computed(() => (user.value?.name?.trim() || user.value?.email || "E").charAt(0).toUpperCase());
const accountTo = computed(() => workspaceSettingsTab(workspace.value, "account"));
const needsYouCount = computed(() => rows.value.filter((row) => row.status.bucket === "needs-you").length);
const noProjects = computed(() => projects.value !== undefined && rows.value.length === 0);

// Phone search: the pill's search button swaps the header for a field that filters the grid.
const searchInput = ref<HTMLInputElement | null>(null);

watch(
  searchOpen,
  async (open) => {
    if (open) {
      await nextTick();
      searchInput.value?.focus();
    }
  },
  { immediate: true },
);

function closeSearch(): void {
  projectQuery.value = "";
  searchOpen.value = false;
}

onBeforeUnmount(() => {
  if (searchOpen.value) {
    closeSearch();
  }
});

function rememberSeen(projectId: string): void {
  const resultTakeId = projects.value?.find((project) => project.id === projectId)?.round?.resultTakeId;

  if (resultTakeId) {
    markSeen(projectId, resultTakeId);
  }
}
</script>

<template>
  <div class="flex w-full flex-col gap-8 px-5 pt-[max(12px,env(safe-area-inset-top))] pb-10 md:px-10 md:pt-8">
    <!-- Phone header (04): search field while searching, otherwise the bell and your initial. -->
    <div class="-mb-8 flex h-11 items-center gap-2 md:hidden">
      <Transition name="home-search" mode="out-in">
        <form v-if="searchOpen" key="search" role="search" class="flex flex-1 items-center gap-2" @submit.prevent="searchInput?.blur()">
          <label class="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-control bg-well px-3 shadow-[inset_0_0_0_1px_var(--av-line)]">
            <UIcon name="i-lucide-search" class="size-4 shrink-0 text-fg-4" />
            <input
              ref="searchInput"
              v-model="projectQuery"
              type="search"
              enterkeyhint="search"
              placeholder="Search projects"
              aria-label="Search projects"
              class="min-w-0 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-4"
            />
          </label>
          <button type="button" class="h-11 shrink-0 px-1 text-[15px] font-medium text-fg-2" @click="closeSearch">Cancel</button>
        </form>
        <div v-else key="bar" class="flex flex-1 items-center justify-end gap-2">
          <button
            type="button"
            :aria-label="needsYouCount ? `Notifications, ${needsYouCount} need you` : 'Notifications'"
            class="relative flex size-9 items-center justify-center rounded-full bg-well shadow-[inset_0_0_0_1px_var(--av-line)]"
            @click="needsYouOpen = true"
          >
            <UIcon name="i-lucide-bell" class="size-4 text-fg-2" />
            <span v-if="needsYouCount" class="absolute top-2 right-[9px] size-[7px] rounded-full bg-ok" />
          </button>
          <NuxtLink
            :to="accountTo"
            aria-label="Account"
            class="flex size-9 items-center justify-center rounded-full bg-line text-[13px] font-semibold text-fg no-underline"
          >
            {{ initial }}
          </NuxtLink>
        </div>
      </Transition>
    </div>

    <h1 class="hidden truncate text-xl font-semibold text-fg md:block">{{ greeting }}</h1>

    <section class="flex flex-col gap-4">
      <h1 class="-mb-1 pt-2 text-[28px] leading-tight font-semibold tracking-[-0.02em] text-fg md:hidden">Projects</h1>

      <!-- From md up the tabs live in the top bar. -->
      <div role="tablist" aria-label="Filter projects" class="-mx-5 flex items-center gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] md:hidden">
        <button
          v-for="item in tabs"
          :key="item.id"
          type="button"
          role="tab"
          :aria-selected="tab === item.id"
          class="flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-200"
          :class="
            tab === item.id
              ? 'bg-fg text-page shadow-[inset_0_0_0_1px_var(--av-fg)]'
              : 'bg-well text-fg-2 shadow-[inset_0_0_0_1px_var(--av-line)]'
          "
          @click="tab = item.id"
        >
          {{ item.label }}
          <span
            v-if="item.id !== 'all'"
            class="text-xs tabular-nums"
            :class="tab === item.id ? 'text-fg-5' : 'text-fg-4'"
          >{{ item.count }}</span>
        </button>
      </div>

      <!-- Phone, no projects yet: one big dashed card that opens Create. -->
      <button
        v-if="noProjects"
        type="button"
        class="mt-2 flex aspect-[9/12] flex-col items-center justify-center gap-3.5 rounded-[24px] border-[1.5px] border-dashed border-line-strong p-6 text-center md:hidden"
        @click="createOpen = true"
      >
        <span class="flex size-14 items-center justify-center rounded-full bg-subtle">
          <UIcon name="i-lucide-folder-plus" class="size-6 text-fg" />
        </span>
        <span class="text-xl font-semibold tracking-[-0.01em] text-fg">Create your first project</span>
        <span class="max-w-[260px] text-sm text-pretty text-fg-3">Add your finished video plus any B-roll, images, or sound. Your agent can use all of it.</span>
      </button>

      <HomeProjectGrid
        :class="noProjects ? 'max-md:hidden' : ''"
        :cards="cards"
        :view="projectView"
        :empty-label="emptyLabel"
        @open="rememberSeen($event.id)"
      />
    </section>
  </div>
</template>

<style scoped>
.home-search-enter-active,
.home-search-leave-active {
  transition:
    opacity 200ms ease,
    translate 200ms cubic-bezier(0.16, 1, 0.3, 1);
}

.home-search-enter-from,
.home-search-leave-to {
  opacity: 0;
  translate: 0 -4px;
}
</style>
