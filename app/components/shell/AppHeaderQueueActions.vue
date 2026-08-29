<script setup lang="ts">
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";

withDefaults(
  defineProps<{
    showFilterButton?: boolean;
  }>(),
  {
    showFilterButton: false,
  },
);

const query = defineModel<string>("query", { default: "" });
const view = defineModel<"list" | "grid">("view", { default: "list" });

const { filterRowOpen, toggleFilterRow } = useAppHeaderContext();

const viewOptions = [
  { title: "List", value: "list" },
  { title: "Grid", value: "grid" },
] as const;

const viewLabel = computed(() => (view.value === "grid" ? "Grid" : "List"));
</script>

<template>
  <div class="flex shrink-0 items-center gap-1.5">
    <v-text-field
      v-model="query"
      class="app-header-filter-field w-[184px]"
      placeholder="Search reels"
      variant="solo-filled"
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

    <v-btn
      v-if="showFilterButton"
      icon
      rounded="lg"
      density="comfortable"
      class="shrink-0"
      :variant="filterRowOpen ? 'tonal' : 'text'"
      :color="filterRowOpen ? 'primary' : 'inherit'"
      :class="{ 'app-header-filter-toggle--active': filterRowOpen }"
      aria-label="Toggle filters"
      :aria-expanded="filterRowOpen"
      @click="toggleFilterRow"
    >
      <v-icon icon="lucide:list-filter" size="18" />
    </v-btn>

    <v-menu location="bottom end" offset="6" :close-on-content-click="true">
      <template #activator="{ props: activatorProps }">
        <v-btn
          v-bind="activatorProps"
          variant="outlined"
          rounded="lg"
          density="comfortable"
          class="text-muted-foreground"
          aria-label="Change view"
        >
          {{ viewLabel }}
          <template #append>
            <v-icon icon="lucide:chevron-down" size="16" />
          </template>
        </v-btn>
      </template>

      <v-card flat rounded="lg" min-width="220" class="overflow-hidden">
        <v-list
          class="bg-transparent p-0!"
          density="compact"
          color="primary"
          nav
          :lines="false"
        >
          <v-list-item
            v-for="option in viewOptions"
            :key="option.value"
            rounded="lg"
            class="mx-1 my-0.5"
            :active="view === option.value"
            @click="view = option.value"
          >
            <v-list-item-title>{{ option.title }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-card>
    </v-menu>
  </div>
</template>

<style scoped>
:deep(.v-list-item) {
  border-radius: 8px;
}
</style>
