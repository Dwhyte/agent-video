<script setup lang="ts">
import { PiniaColadaDevtools } from "@pinia/colada-devtools";
import AppToaster from "~/components/AppToaster.vue";
</script>

<template>
  <UApp>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <AppToaster />
  </UApp>
  <PiniaColadaDevtools />
</template>
