<script setup lang="ts">
import PlayerPage from "~/components/player/PlayerPage.vue";
import { isNotFoundError } from "~/lib/toUserMessage";
import { workspaceHome } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();
const takeId = computed(() => String(route.params.id ?? ""));
const workspace = computed(() => String(route.params.workspace ?? ""));

// The take only tells us which project to review and which version to start on.
const { data, error } = await useAsyncData(
  () => `take-${takeId.value}`,
  () => useNuxtApp().$trpc.studio.getTake.query({ takeId: takeId.value }),
);

usePageTopBar({ kind: "player" });
</script>

<template>
  <PlayerPage
    v-if="data"
    :key="data.projectId"
    :project-id="data.projectId"
    :take-id="data.id"
    :workspace="workspace"
  />
  <div v-else class="flex h-svh flex-col items-center justify-center gap-3 px-6 text-center">
    <p class="text-sm text-[#a3a3a3]">
      {{ error && isNotFoundError(error) ? "This version was not found." : error ? "Something went wrong loading this version." : "Loading" }}
    </p>
    <NuxtLink v-if="error" :to="workspaceHome(workspace)" class="text-sm font-medium text-[#fafafa]">Back to projects</NuxtLink>
  </div>
</template>
