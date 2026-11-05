<script setup lang="ts">
import { useMe } from "~/features/auth/queries";
import { isWorkspaceSection, workspaceConnections, workspaceHome } from "#shared/workspacePaths";
import { createMenuItems } from "~/composables/useAppChrome";

const route = useRoute();
const { data: user } = useMe();
const { startSomethingOpen, onCreateAction } = useAppChrome();

const initial = computed(() => {
  const name = user.value?.name?.trim() ?? "";
  return name.charAt(0).toUpperCase() || "E";
});

const slug = computed(() => user.value?.workspaceSlug ?? "");
const homeTo = computed(() => (slug.value ? workspaceHome(slug.value) : "/"));
const connectionsTo = computed(() => (slug.value ? workspaceConnections(slug.value) : "/connections"));
const projectsActive = computed(() =>
  slug.value !== ""
  && (isWorkspaceSection(route.path, slug.value, "home")
    || isWorkspaceSection(route.path, slug.value, "projects")),
);
const connectionsActive = computed(() => slug.value !== "" && isWorkspaceSection(route.path, slug.value, "connections"));

const tabClass = "size-11 rounded-full! p-0";
</script>

<template>
  <UButton
    type="button"
    icon="i-lucide-plus"
    color="neutral"
    variant="solid"
    size="xl"
    square
    aria-label="Start something"
    class="fixed right-4 z-40 size-14 rounded-full! shadow-lg md:hidden"
    :style="{ bottom: 'calc(44px + 16px + env(safe-area-inset-bottom, 0px))' }"
    :ui="{ leadingIcon: 'size-6' }"
    @click="startSomethingOpen = true"
  />

  <nav
    class="fixed inset-x-0 bottom-0 z-30 border-t border-default bg-default md:hidden"
    :style="{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }"
    aria-label="Workspace"
  >
    <div class="grid h-11 grid-cols-4">
      <UButton
        :to="homeTo"
        icon="i-lucide-gallery-vertical-end"
        color="neutral"
        variant="ghost"
        size="xl"
        square
        aria-label="Projects"
        :aria-current="projectsActive ? 'page' : undefined"
        :class="[tabClass, projectsActive ? 'text-default' : 'text-muted']"
      />
      <UButton
        type="button"
        icon="i-lucide-users"
        color="neutral"
        variant="ghost"
        size="xl"
        square
        aria-label="Shared"
        :class="[tabClass, 'text-muted']"
      />
      <UButton
        :to="connectionsTo"
        icon="i-lucide-plug"
        color="neutral"
        variant="ghost"
        size="xl"
        square
        aria-label="Connections"
        :aria-current="connectionsActive ? 'page' : undefined"
        :class="[tabClass, connectionsActive ? 'text-default' : 'text-muted']"
      />
      <span class="flex items-center justify-center" aria-label="Account">
        <span class="flex size-7 items-center justify-center rounded-full bg-accented text-xs font-semibold text-default">
          {{ initial }}
        </span>
      </span>
    </div>
  </nav>

  <UDrawer
    v-model:open="startSomethingOpen"
    title="Start something"
    description="Name a project, upload, or paste a link."
    :close="true"
  >
    <template #body>
      <div class="flex flex-col gap-1">
        <UButton
          v-for="item in createMenuItems"
          :key="item.action"
          type="button"
          color="neutral"
          variant="ghost"
          size="xl"
          :icon="item.icon"
          class="h-auto min-h-11 justify-start rounded-control px-2 py-2 text-start"
          @click="onCreateAction(item.action)"
        >
          <span class="flex flex-col items-start leading-snug">
            <span class="text-[15px] font-medium">{{ item.label }}</span>
            <span class="text-[13px] text-muted">{{ item.detail }}</span>
          </span>
        </UButton>
      </div>
    </template>
  </UDrawer>
</template>
