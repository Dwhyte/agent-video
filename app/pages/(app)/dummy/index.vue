<script setup lang="ts">
import { useDummy } from "~/features/dummy/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "hub",
});

const { data } = useDummy();
</script>

<template>
  <div class="app-page-shell">
    <h1 class="app-page-title flex items-center gap-2.5">
      <v-icon icon="carbon:skill-level" size="28" />
      <span>{{ data?.message }}</span>
    </h1>
  </div>
</template>

<style lang="scss" scoped></style>
