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
  <div class="max-w-7xl px-6 pb-16 pt-14 md:px-8 md:pt-28">
    <h1
      class="flex items-center gap-3 text-2xl font-bold tracking-tight text-foreground md:text-3xl"
    >
      <v-icon icon="carbon:skill-level" size="36" />
      <span>{{ data?.message }}</span>
    </h1>
  </div>
</template>

<style lang="scss" scoped></style>
