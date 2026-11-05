<script setup lang="ts">
import { useMe } from "~/features/auth/queries";
import { isWorkspaceSection, workspaceConnections, workspaceHome, workspaceSettings } from "#shared/workspacePaths";

const route = useRoute();
const { data: user } = useMe();
const { needsYouOpen } = useAppChrome();

const initial = computed(() => {
  const name = user.value?.name?.trim() ?? "";
  return name.charAt(0).toUpperCase() || "E";
});

const slug = computed(() => user.value?.workspaceSlug ?? "");
const homeTo = computed(() => (slug.value ? workspaceHome(slug.value) : "/"));
const connectionsTo = computed(() => (slug.value ? workspaceConnections(slug.value) : "/connections"));
const settingsTo = computed(() => (slug.value ? workspaceSettings(slug.value) : "/settings"));
const projectsActive = computed(() =>
  slug.value !== ""
  && (isWorkspaceSection(route.path, slug.value, "home")
    || isWorkspaceSection(route.path, slug.value, "projects")),
);
const connectionsActive = computed(() => slug.value !== "" && isWorkspaceSection(route.path, slug.value, "connections"));
const settingsActive = computed(() => slug.value !== "" && isWorkspaceSection(route.path, slug.value, "settings"));

const iconButton = {
  base: "chrome-nav-btn rounded-chrome",
  leadingIcon: "chrome-icon-17",
};
</script>

<template>
  <nav
    aria-label="Workspace"
    class="hidden w-12 shrink-0 flex-col items-center justify-between border-e border-[#1c1c1c] bg-[#0f0f0f] py-2.5 md:flex"
  >
    <div class="flex flex-col items-center gap-1">
      <UButton
        type="button"
        color="neutral"
        variant="solid"
        size="xs"
        class="chrome-mark rounded-chrome mb-2"
        aria-label="Needs you"
        @click="needsYouOpen = true"
      >
        E
      </UButton>
      <UButton
        :to="homeTo"
        icon="i-lucide-gallery-vertical-end"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        aria-label="Projects"
        :aria-current="projectsActive ? 'page' : undefined"
        :class="projectsActive ? 'chrome-nav-on' : undefined"
        :ui="iconButton"
      />
      <UButton
        type="button"
        icon="i-lucide-users"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        aria-label="People"
        :ui="iconButton"
      />
      <UButton
        :to="connectionsTo"
        icon="i-lucide-plug"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        aria-label="Connections"
        :aria-current="connectionsActive ? 'page' : undefined"
        :class="connectionsActive ? 'chrome-nav-on' : undefined"
        :ui="iconButton"
      />
    </div>
    <div class="flex flex-col items-center gap-1">
      <div class="relative">
        <UButton
          type="button"
          icon="i-lucide-bell"
          color="neutral"
          variant="ghost"
          size="xs"
          square
          aria-label="Notifications"
          :ui="iconButton"
        />
        <span class="pointer-events-none absolute top-[7px] right-2 size-1.5 rounded-full bg-[#4ade80]" />
      </div>
      <UButton
        :to="settingsTo"
        icon="i-lucide-settings"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        aria-label="Settings"
        :aria-current="settingsActive ? 'page' : undefined"
        :class="settingsActive ? 'chrome-nav-on' : undefined"
        :ui="iconButton"
      />
      <span
        aria-label="Account"
        class="mt-1 flex size-[26px] items-center justify-center rounded-full bg-[#262626] text-[11px] leading-none font-semibold text-[#fafafa]"
      >
        {{ initial }}
      </span>
    </div>
  </nav>
</template>
