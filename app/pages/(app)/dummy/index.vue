<script setup lang="ts">
import { useDummy, useOMG } from "~/features/dummy/queries";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "hub",
});

const { data } = useDummy();
const omg = useOMG();
</script>

<template>
  <div class="app-page-shell">
    <h1 class="app-page-title flex items-center gap-2.5">
      <v-icon icon="carbon:skill-level" size="28" />
      <span>{{ data?.message }}</span>
      <span>{{ data?.timestamp }}</span>
    </h1>
    <p>{{ omg }}</p>
    <div class="grid grid-cols-2 gap-4">
      <div v-for="item in data?.randomArray" :key="item">
        <span>{{ item }}</span>
      </div>
      <div v-for="(value, key) in data?.randomObject" :key="key">
        <span>{{ key }}</span>
        <span>{{ value }}</span>
      </div>
      <div>
        <span>{{ data?.Darren }}</span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped></style>
