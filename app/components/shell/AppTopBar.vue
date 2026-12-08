<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import CrumbBar from "~/components/shell/CrumbBar.vue";
import EvieWordmark from "~/components/shell/EvieWordmark.vue";
import type { AppTopBar } from "~/composables/useAppChrome";
import { useLogout } from "~/features/auth/mutations";
import { useMe } from "~/features/auth/queries";
import { homeStatus, useSeenResults } from "~/features/studio/homeStatus";
import { useStudioProjects } from "~/features/studio/queries";
import { menuDangerItem, menuUi } from "~/lib/menuUi";
import { useProjectDraftStore } from "~/stores/projectDraft";
import { workspaceConnections, workspaceHome, workspaceReel, workspaceSettings } from "#shared/workspacePaths";

const props = defineProps<{
  topBar: Exclude<AppTopBar, { kind: "hidden" } | { kind: "player" }>;
}>();

const { projectQuery, needsYouOpen, openNewProject } = useAppChrome();
const { data: user } = useMe();
const { data: projects } = useStudioProjects();
const { seen } = useSeenResults();
const draft = useProjectDraftStore();
const logout = useLogout();

const slug = computed(() => user.value?.workspaceSlug ?? "");
const homeTo = computed(() => (slug.value ? workspaceHome(slug.value) : "/"));
const settingsTo = computed(() => (slug.value ? workspaceSettings(slug.value) : "/settings"));
const connectionsTo = computed(() => (slug.value ? workspaceConnections(slug.value) : "/settings"));

const needsYou = computed(() =>
  (projects.value ?? []).some((project) => homeStatus(project, seen.value[project.id]).bucket === "needs-you"),
);

const uploading = computed(() => draft.visible && draft.uploadStarted && draft.phase !== "ready");

/** Uploads button: back to the reel that's uploading; its player shows the progress. */
function openUploading(): void {
  if (draft.uploadingProjectId && slug.value) {
    void navigateTo(workspaceReel(slug.value, draft.uploadingProjectId));
  }
}

const accountItems = computed<DropdownMenuItem[][]>(() => [
  [
    { label: user.value?.email ?? "Account", type: "label" },
  ],
  [
    { label: "Settings", icon: "i-lucide-settings", to: settingsTo.value },
    { label: "Connections", icon: "i-lucide-plug", to: connectionsTo.value },
  ],
  [
    {
      label: "Log out",
      icon: "i-lucide-log-out",
      class: menuDangerItem,
      ui: { itemLeadingIcon: "text-[#dc2626]" },
      onSelect: () => {
        void logout.mutateAsync();
      },
    },
  ],
]);

const helpItems = computed<DropdownMenuItem[][]>(() => [
  [
    { label: "Connect an agent", icon: "i-lucide-plug", to: connectionsTo.value },
    { label: "Agent setup guide", icon: "i-lucide-book-open", to: "/onboarding/agents" },
  ],
]);

// ⌘K focuses search, wherever focus is.
const search = ref<HTMLInputElement | null>(null);

function onKeydown(event: KeyboardEvent): void {
  if (props.topBar.kind === "home" && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    search.value?.focus();
  }
}

onMounted(() => window.addEventListener("keydown", onKeydown));
onUnmounted(() => window.removeEventListener("keydown", onKeydown));

const icon =
  "relative flex size-[34px] shrink-0 items-center justify-center rounded-chrome text-fg-2 outline-none transition-colors hover:bg-raised hover:text-fg focus-visible:ring-2 focus-visible:ring-link/40 data-[state=open]:bg-raised data-[state=open]:text-fg disabled:pointer-events-none disabled:text-fg-5";
</script>

<template>
  <div v-if="topBar.kind === 'settings'" class="hidden md:block">
    <CrumbBar title="Settings" icon="i-lucide-settings" :fallback="homeTo">
      <span class="hidden max-w-[40%] shrink-0 truncate text-xs text-fg-4 sm:inline">{{ topBar.email }}</span>
    </CrumbBar>
  </div>

  <header v-else class="hidden h-14 shrink-0 items-center gap-2 bg-page ps-3 pe-4 md:flex">
    <NuxtLink :to="homeTo" class="flex h-[34px] items-center px-1 text-fg no-underline" aria-label="Home">
      <EvieWordmark />
    </NuxtLink>

    <div class="flex-1" />

    <label
      class="flex h-[34px] w-[220px] items-center gap-2 rounded-chrome bg-well px-2.5 shadow-[inset_0_0_0_1px_var(--av-hairline)] transition-shadow focus-within:shadow-[inset_0_0_0_1px_var(--av-line-strong)]"
    >
      <UIcon name="i-lucide-search" class="size-[14px] shrink-0 text-fg-4" />
      <input
        ref="search"
        v-model="projectQuery"
        type="search"
        placeholder="Search reels"
        aria-label="Search reels"
        class="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-fg-4"
      />
    </label>

    <button
      type="button"
      class="ms-1 flex h-[34px] shrink-0 items-center rounded-full px-4 text-[13px] font-medium text-fg shadow-[inset_0_0_0_1px_var(--av-line-strong)] outline-none transition-colors hover:bg-raised focus-visible:ring-2 focus-visible:ring-link/40"
      @click="openNewProject"
    >
      New reel
    </button>

    <UDropdownMenu :items="accountItems" :content="{ align: 'end', sideOffset: 6 }" :ui="menuUi">
      <button type="button" :class="[icon, 'ms-2']" aria-label="Account">
        <UIcon name="i-lucide-user" class="size-[18px]" />
      </button>
    </UDropdownMenu>

    <span class="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden="true" />

    <button
      type="button"
      :class="icon"
      :disabled="!uploading || !draft.uploadingProjectId"
      :aria-label="uploading ? `Uploading, ${draft.overallPercent}%. Open the reel` : 'Uploads'"
      @click="openUploading"
    >
      <UIcon name="i-lucide-square-arrow-down" class="size-[18px]" />
      <span v-if="uploading" class="absolute top-[7px] right-[7px] size-[7px] rounded-full bg-link ring-2 ring-page" />
    </button>

    <button type="button" :class="icon" :aria-label="needsYou ? 'Notifications, something needs you' : 'Notifications'" @click="needsYouOpen = true">
      <UIcon name="i-lucide-bell" class="size-[18px]" />
      <span v-if="needsYou" class="absolute top-[6px] right-[8px] size-[7px] rounded-full bg-link ring-2 ring-page" />
    </button>

    <UDropdownMenu :items="helpItems" :content="{ align: 'end', sideOffset: 6 }" :ui="menuUi">
      <button type="button" :class="icon" aria-label="Help">
        <UIcon name="i-lucide-circle-help" class="size-[18px]" />
      </button>
    </UDropdownMenu>
  </header>
</template>
