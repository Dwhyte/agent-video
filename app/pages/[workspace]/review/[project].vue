<script setup lang="ts">
import { workspaceReel } from "#shared/workspacePaths";

// Old review links: same player, new path.
definePageMeta({
  middleware: [
    "auth",
    "workspace",
    (to) => navigateTo(workspaceReel(String(to.params.workspace ?? ""), String(to.params.project ?? "")), { replace: true, redirectCode: 301 }),
  ],
});
</script>

<template>
  <div />
</template>
