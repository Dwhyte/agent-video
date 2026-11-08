<script setup lang="ts">
import { workspaceConnections } from "#shared/workspacePaths";

definePageMeta({
  layout: "app",
  middleware: ["auth", "workspace"],
});

const route = useRoute();

await navigateTo(workspaceConnections(String(route.params.workspace ?? "")), { replace: true });
</script>

<template>
  <div />
</template>
