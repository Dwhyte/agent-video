<script setup lang="ts">
definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderHideDefaults: true,
  appHeaderBottomBorder: true,
});
</script>

<template>
  <div class="app-page-shell">
    <h1 class="app-page-title">Recently deleted</h1>
  </div>
</template>
