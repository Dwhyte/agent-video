<script setup lang="ts">
definePageMeta({
  layout: "app",
  middleware: ["auth"],
  hideAppHeader: true,
  pageTransition: false,
  viewTransition: false,
});
</script>

<template>
  <div class="app-page-shell">
    <h1 class="app-page-title">Insights</h1>
  </div>
</template>
