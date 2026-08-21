<script setup lang="ts">
definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "stack",
  appHeaderBackTo: "/",
  appHeaderLayout: "breadcrumbs",
  appHeaderHideDefaults: true,
  appHeaderBottomBorder: true,
});
</script>

<template>
  <div class="app-page-shell">
    <div class="px-10 py-8">
      <h1 class="text-3xl font-semibold tracking-tight text-[#00000080]">
        Discovery
      </h1>
    </div>
  </div>
</template>

<style lang="scss" scoped></style>
