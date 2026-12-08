<script setup lang="ts">
import HomeProjectGrid, { type HomeCard } from "~/components/home/HomeProjectGrid.vue";
import { useMe } from "~/features/auth/queries";
import { useStudioProjects } from "~/features/studio/queries";
import { homeStatus, relativeUpdated, useSeenResults } from "~/features/studio/homeStatus";
import { workspaceReel, workspaceSettingsTab } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();
const workspace = computed(() => String(route.params.workspace ?? ""));
const { data: projects } = useStudioProjects();
const { data: user } = useMe();
const { projectQuery, searchOpen, needsYouOpen, createOpen } = useAppChrome();
const { seen, hydrate, markSeen } = useSeenResults();

onMounted(hydrate);

usePageTopBar({ kind: "home" });

const rows = computed(() =>
  (projects.value ?? []).map((project) => ({ project, status: homeStatus(project, seen.value[project.id]) })),
);

// Newest activity first.
const cards = computed<HomeCard[]>(() => {
  const query = projectQuery.value.trim().toLowerCase();

  return rows.value
    .filter((row) => query === "" || row.project.name.toLowerCase().includes(query))
    .sort((left, right) => new Date(right.project.updatedAt).getTime() - new Date(left.project.updatedAt).getTime())
    .map(({ project, status }) => ({
      id: project.id,
      href: workspaceReel(workspace.value, project.id),
      name: project.name,
      coverUrl: project.coverUrl,
      version: project.versionLabel,
      updated: relativeUpdated(project.updatedAt),
      status,
    }));
});

const emptyLabel = computed(() => (projectQuery.value.trim() !== "" && rows.value.length > 0 ? "No reels match" : "No reels yet"));

// Phone header: bell with a dot while something needs you, then your initial.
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
  <div class="flex w-full flex-col gap-8 px-5 pt-[max(12px,env(safe-area-inset-top))] pb-10 md:px-7 md:pt-6">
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
              placeholder="Search reels"
              aria-label="Search reels"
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

    <section class="flex flex-col gap-4">
      <h1 class="-mb-1 pt-2 text-[28px] leading-tight font-semibold tracking-[-0.02em] text-fg md:hidden">Reels</h1>

      <!-- Phone, no reels yet: one big dashed card that opens Create. -->
      <button
        v-if="noProjects"
        type="button"
        class="mt-2 flex aspect-[9/12] flex-col items-center justify-center gap-3.5 rounded-[24px] border-[1.5px] border-dashed border-line-strong p-6 text-center md:hidden"
        @click="createOpen = true"
      >
        <span class="flex size-14 items-center justify-center rounded-full bg-subtle">
          <UIcon name="i-lucide-folder-plus" class="size-6 text-fg" />
        </span>
        <span class="text-xl font-semibold tracking-[-0.01em] text-fg">Create your first reel</span>
        <span class="max-w-[260px] text-sm text-pretty text-fg-3">Add your finished video plus any B-roll, images, or sound. Your agent can use all of it.</span>
      </button>

      <HomeProjectGrid
        :class="noProjects ? 'max-md:hidden' : ''"
        :cards="cards"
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
