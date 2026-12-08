<script setup lang="ts">
import PlayerPage from "~/components/player/PlayerPage.vue";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();
const projectId = computed(() => String(route.params.id ?? ""));
const workspace = computed(() => String(route.params.workspace ?? ""));

usePageTopBar({ kind: "player" });
</script>

<template>
  <PlayerPage :key="projectId" :project-id="projectId" take-id="" :workspace="workspace" />
</template>
