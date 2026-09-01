<script setup lang="ts">
const query = defineModel<string>("query", { default: "" });
</script>

<template>
  <v-text-field
    v-model="query"
    class="app-header-filter-field w-[184px]"
    placeholder="Search reels"
    variant="outlined"
    flat
    density="compact"
    hide-details
    single-line
    persistent-placeholder
    rounded="lg"
    center-affix
  >
    <template #prepend-inner>
      <v-icon icon="lucide:search" size="18" color="black/50" />
    </template>
  </v-text-field>
</template>
