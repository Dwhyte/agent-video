<script setup lang="ts">
definePageMeta({
  layout: "app",
  middleware: ["auth"],
  hideAppHeader: true,
});
</script>

<template>
  <div class="app-page-shell">
    <h1 class="app-page-title">Recently deleted</h1>
    <p>Here you can see the recently deleted items.</p>
  </div>
</template>
