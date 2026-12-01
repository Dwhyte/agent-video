<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import { useLogout } from "~/features/auth/mutations";
import { useMe } from "~/features/auth/queries";
import { menuDangerItem, menuUi } from "~/lib/menuUi";
import { isWorkspaceSection, workspaceConnections, workspaceHome, workspaceSettings } from "#shared/workspacePaths";

const route = useRoute();
const { data: user } = useMe();
const { needsYouOpen } = useAppChrome();
const logout = useLogout();

const initial = computed(() => {
  const name = user.value?.name?.trim() ?? "";
  return name.charAt(0).toUpperCase() || "E";
});

const slug = computed(() => user.value?.workspaceSlug ?? "");
const homeTo = computed(() => (slug.value ? workspaceHome(slug.value) : "/"));
const agentsTo = computed(() => (slug.value ? workspaceConnections(slug.value) : "/settings"));
const settingsTo = computed(() => (slug.value ? workspaceSettings(slug.value) : "/settings"));
const projectsActive = computed(() =>
  slug.value !== ""
  && (isWorkspaceSection(route.path, slug.value, "home")
    || isWorkspaceSection(route.path, slug.value, "projects")),
);
const agentsActive = computed(() => slug.value !== "" && route.path.startsWith(workspaceSettings(slug.value)) && route.query.tab === "connections");

const iconButton = {
  base: "chrome-nav-btn rounded-chrome",
  leadingIcon: "chrome-icon-17",
};

const accountItems = computed<DropdownMenuItem[][]>(() => [
  [
    { label: "Settings", icon: "i-lucide-settings", to: settingsTo.value },
    // Evie has no workspace trash or multiple workspaces yet; shown so the menu matches the design.
    { label: "Trash", icon: "i-lucide-trash-2", disabled: true },
  ],
  [
    {
      label: "Switch workspace",
      icon: "i-lucide-arrow-left-right",
      children: [[{ label: "Personal", icon: "i-lucide-user", trailingIcon: "i-lucide-check" }]],
    },
    { label: "Create workspace", icon: "i-lucide-plus", disabled: true },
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
</script>

<template>
  <nav
    aria-label="Workspace"
    class="hidden w-[60px] shrink-0 flex-col items-center justify-between border-e border-hairline bg-panel py-3.5 md:flex"
  >
    <div class="flex flex-col items-center gap-1.5">
      <UButton
        type="button"
        color="neutral"
        variant="solid"
        size="xs"
        class="chrome-mark rounded-chrome mb-2.5 !size-8"
        aria-label="Needs you"
        @click="needsYouOpen = true"
      >
        E
      </UButton>
      <UButton
        :to="homeTo"
        icon="i-lucide-layout-grid"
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
        :to="agentsTo"
        icon="i-lucide-bot"
        color="neutral"
        variant="ghost"
        size="xs"
        square
        aria-label="Agents"
        :aria-current="agentsActive ? 'page' : undefined"
        :class="agentsActive ? 'chrome-nav-on' : undefined"
        :ui="iconButton"
      />
    </div>
    <div class="flex flex-col items-center gap-2">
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
          @click="needsYouOpen = true"
        />
        <span class="pointer-events-none absolute top-[7px] right-[9px] size-1.5 rounded-full bg-link" />
      </div>
      <UDropdownMenu
        :items="accountItems"
        :content="{ side: 'right', align: 'end', sideOffset: 10 }"
        :ui="menuUi"
      >
        <button
          type="button"
          aria-label="Account and workspace"
          class="flex size-[34px] items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-link"
        >
          <span class="flex size-[26px] items-center justify-center rounded-full bg-link/12 text-[11px] leading-none font-semibold text-link dark:bg-line-strong dark:text-fg">
            {{ initial }}
          </span>
        </button>
      </UDropdownMenu>
    </div>
  </nav>
</template>
