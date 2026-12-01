<script setup lang="ts">
import { useMe } from "~/features/auth/queries";
import { useConnections } from "~/features/connections/queries";
import { useStudioProjects } from "~/features/studio/queries";
import {
  isWorkspaceSection,
  workspaceConnections,
  workspaceHome,
  workspaceProject,
  workspaceSettings,
  workspaceSettingsTab,
} from "#shared/workspacePaths";

/**
 * Phone side menu (05): Nuxt UI's Slideover from the left, restyled to the design. Places on
 * top, Get started progress above Notifications and Settings, you at the bottom.
 */
const route = useRoute();
const { data: user } = useMe();
const { data: projects } = useStudioProjects();
const { data: connections } = useConnections();
const { menuOpen, createOpen, needsYouOpen } = useAppChrome();

const slug = computed(() => user.value?.workspaceSlug ?? "");
const name = computed(() => user.value?.name?.trim() || user.value?.email || "You");
const initial = computed(() => name.value.charAt(0).toUpperCase() || "E");

const projectCount = computed(() => projects.value?.length ?? 0);
const connectionCount = computed(() => connections.value?.length ?? 0);
const onProjects = computed(
  () => slug.value !== "" && (isWorkspaceSection(route.path, slug.value, "home") || isWorkspaceSection(route.path, slug.value, "projects")),
);
const onConnections = computed(
  () => slug.value !== "" && isWorkspaceSection(route.path, slug.value, "settings") && route.query.tab === "connections",
);

const nav = computed(() => [
  { label: "Projects", icon: "i-lucide-folders", to: slug.value ? workspaceHome(slug.value) : "/", count: projectCount.value, on: onProjects.value },
  // Sharing isn't built yet; the row is here so the menu matches the design.
  { label: "Shared with me", icon: "i-lucide-users", to: null, count: null, on: false },
  { label: "Connections", icon: "i-lucide-plug", to: slug.value ? workspaceConnections(slug.value) : "/settings", count: connectionCount.value, on: onConnections.value },
]);

/**
 * Get started: four real steps, read from what's already loaded. Hidden once all four are done.
 * The card names the next step and takes you there.
 */
const steps = computed(() => {
  const list = projects.value ?? [];
  const first = list[0];

  return [
    { done: connectionCount.value > 0, label: "Connect an agent", go: () => goTo(slug.value ? workspaceConnections(slug.value) : "/settings") },
    { done: list.length > 0, label: "Create your first project", go: () => (createOpen.value = true) },
    {
      done: list.some((project) => project.unsent.count > 0 || project.round !== null),
      label: "Leave your first note",
      go: () => first && goTo(workspaceProject(slug.value, first.id)),
    },
    {
      done: list.some((project) => project.round !== null),
      label: "Send your first notes",
      go: () => first && goTo(workspaceProject(slug.value, first.id)),
    },
  ];
});
const doneCount = computed(() => steps.value.filter((step) => step.done).length);
const nextStep = computed(() => steps.value.find((step) => !step.done) ?? null);
const showGetStarted = computed(() => projects.value !== undefined && connections.value !== undefined && nextStep.value !== null);

function goTo(to: string): void {
  menuOpen.value = false;
  void navigateTo(to);
}

function startNext(): void {
  const step = nextStep.value;
  menuOpen.value = false;
  step?.go();
}

function openNotifications(): void {
  menuOpen.value = false;
  needsYouOpen.value = true;
}

// Navigating anywhere closes the menu.
watch(() => route.fullPath, () => (menuOpen.value = false));

const ui = {
  overlay: "bg-black/40 dark:bg-black/60 data-[state=open]:animate-[fade-in_380ms_cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:animate-[fade-out_240ms_ease-in]",
  content:
    "w-[300px] max-w-[85vw] bg-raised shadow-[1px_0_0_var(--av-line)] ring-0 divide-y-0 data-[state=open]:animate-[slide-in-from-left_380ms_cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:animate-[slide-out-to-left_240ms_cubic-bezier(0.32,0.72,0,1)]",
};
</script>

<template>
  <USlideover v-model:open="menuOpen" side="left" title="Menu" description="Places in Evie, settings and your account." :ui="ui">
    <template #content>
      <nav
        class="flex h-full flex-col gap-0.5 overflow-y-auto px-3 pt-[max(12px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))]"
        aria-label="Menu"
      >
        <div class="mb-2 flex h-12 items-center gap-2.5 px-2.5">
          <span class="flex size-7 items-center justify-center rounded-chrome bg-fg text-sm font-bold text-page">E</span>
          <span class="flex-1 text-[17px] font-semibold text-fg">Evie</span>
          <button
            type="button"
            aria-label="Close menu"
            class="flex size-9 items-center justify-center rounded-full text-fg-3 active:bg-hairline"
            @click="menuOpen = false"
          >
            <UIcon name="i-lucide-chevron-left" class="size-5" />
          </button>
        </div>

        <template v-for="item in nav" :key="item.label">
          <NuxtLink
            v-if="item.to"
            :to="item.to"
            class="menu-row no-underline"
            :class="item.on ? 'bg-hairline text-fg' : 'text-fg-3'"
            :aria-current="item.on ? 'page' : undefined"
            @click="menuOpen = false"
          >
            <UIcon :name="item.icon" class="size-[19px] shrink-0" />
            <span class="flex-1 text-base font-medium">{{ item.label }}</span>
            <span v-if="item.count" class="text-[13px] text-fg-4 tabular-nums">{{ item.count }}</span>
          </NuxtLink>
          <div v-else class="menu-row text-fg-4" aria-disabled="true">
            <UIcon :name="item.icon" class="size-[19px] shrink-0" />
            <span class="flex-1 text-base font-medium">{{ item.label }}</span>
            <span class="text-xs text-fg-5">Soon</span>
          </div>
        </template>

        <div class="flex-1" />

        <button
          v-if="showGetStarted"
          type="button"
          class="get-started mx-0.5 mb-2 flex items-center gap-3 rounded-[16px] py-2.5 pr-2.5 pl-3 text-left active:opacity-85"
          @click="startNext"
        >
          <span
            class="flex size-[38px] shrink-0 items-center justify-center rounded-full"
            :style="{ background: `conic-gradient(#0011ff 0 ${doneCount * 25}%, var(--av-line) ${doneCount * 25}% 100%)` }"
          >
            <span class="get-started-hole flex size-[30px] items-center justify-center rounded-full text-xs font-semibold text-fg tabular-nums">
              {{ doneCount }}/4
            </span>
          </span>
          <span class="flex min-w-0 flex-1 flex-col gap-px leading-[1.3]">
            <span class="text-sm font-semibold text-fg">Get started</span>
            <span class="truncate text-[13px] text-fg-3">{{ nextStep?.label }}</span>
          </span>
          <span class="flex size-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--av-fg)_6%,transparent)]">
            <UIcon name="i-lucide-arrow-right" class="size-3.5 text-fg-2" />
          </span>
        </button>

        <button type="button" class="menu-row text-fg-3" @click="openNotifications">
          <UIcon name="i-lucide-bell" class="size-[19px] shrink-0" />
          <span class="text-base font-medium">Notifications</span>
        </button>
        <NuxtLink :to="slug ? workspaceSettings(slug) : '/settings'" class="menu-row text-fg-3 no-underline" @click="menuOpen = false">
          <UIcon name="i-lucide-settings" class="size-[19px] shrink-0" />
          <span class="text-base font-medium">Settings</span>
        </NuxtLink>
        <NuxtLink
          :to="slug ? workspaceSettingsTab(slug, 'account') : '/settings?tab=account'"
          class="flex h-[52px] items-center gap-3 px-2.5 text-fg no-underline"
          @click="menuOpen = false"
        >
          <span class="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-line text-[13px] font-semibold dark:bg-line-strong dark:text-fg">{{ initial }}</span>
          <span class="min-w-0 flex-1 truncate text-base font-medium">{{ name }}</span>
        </NuxtLink>
      </nav>
    </template>
  </USlideover>
</template>

<style scoped>
.menu-row {
  display: flex;
  height: 48px;
  align-items: center;
  gap: 14px;
  border-radius: 12px;
  padding: 0 12px;
  text-align: left;
  transition: background-color 150ms ease;
}

button.menu-row:active,
a.menu-row:active {
  background: var(--av-hairline);
}

.get-started {
  background: linear-gradient(180deg, color-mix(in srgb, #0011ff 9%, var(--av-raised)), var(--av-panel));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--av-link) 18%, transparent);
}

.get-started-hole {
  background: color-mix(in srgb, #0011ff 9%, var(--av-raised));
}
</style>
