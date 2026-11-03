<script setup lang="ts">
import { useMe } from "~/features/auth/queries";

const route = useRoute();
const { data: user } = useMe();

const initial = computed(() => {
  const name = user.value?.name?.trim() ?? "";
  return name.charAt(0).toUpperCase() || "E";
});

const projectsActive = computed(() => route.path === "/");
const connectionsActive = computed(() => route.path.startsWith("/connections"));
const settingsActive = computed(() => route.path.startsWith("/settings"));

function itemClass(active: boolean): string {
  return active ? "bg-accented text-default" : "";
}
</script>

<template>
  <nav
    aria-label="Workspace"
    class="flex w-14 shrink-0 flex-col items-center justify-between border-e border-default bg-muted py-3"
  >
    <div class="flex flex-col items-center gap-2">
      <span
        class="mb-2.5 flex size-[30px] items-center justify-center rounded-md bg-inverted text-[15px] font-bold text-inverted"
      >
        E
      </span>
      <UButton
        to="/"
        icon="i-tabler-folder"
        color="neutral"
        variant="ghost"
        square
        aria-label="Projects"
        :aria-current="projectsActive ? 'page' : undefined"
        :class="itemClass(projectsActive)"
      />
      <UButton
        type="button"
        icon="i-tabler-users"
        color="neutral"
        variant="ghost"
        square
        aria-label="People"
      />
      <UButton
        to="/connections"
        icon="i-tabler-plug"
        color="neutral"
        variant="ghost"
        square
        aria-label="Connections"
        :aria-current="connectionsActive ? 'page' : undefined"
        :class="itemClass(connectionsActive)"
      />
    </div>
    <div class="flex flex-col items-center gap-2">
      <UButton
        type="button"
        icon="i-tabler-bell"
        color="neutral"
        variant="ghost"
        square
        aria-label="Notifications"
      />
      <UButton
        to="/settings"
        icon="i-tabler-settings"
        color="neutral"
        variant="ghost"
        square
        aria-label="Settings"
        :aria-current="settingsActive ? 'page' : undefined"
        :class="itemClass(settingsActive)"
      />
      <span
        aria-label="Account"
        class="mt-1.5 flex size-[30px] items-center justify-center rounded-full bg-accented text-xs font-semibold text-default"
      >
        {{ initial }}
      </span>
    </div>
  </nav>
</template>
