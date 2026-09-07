<script setup lang="ts">
import AppSelect, { type AppSelectOption } from "~/components/ui/AppSelect.vue";
import AppSelectItem from "~/components/ui/AppSelectItem.vue";
import type { ReelSortDirection, ReelSortField } from "~/lib/reel-labels";
import type { PageViewMode } from "~/stores/pageView";
import type { ReelSummary } from "~/types/reel";

type StatusFilter = string | null;

const props = defineProps<{
  reels: ReelSummary[];
}>();

const statusFilter = defineModel<StatusFilter>("status", { default: null });
const tagFilter = defineModel<string | null>("tag", { default: null });
const sortField = defineModel<ReelSortField>("sortField", {
  default: "updatedAt",
});
const sortDirection = defineModel<ReelSortDirection>("sortDirection", {
  default: "desc",
});
const view = defineModel<PageViewMode>("view", { default: "list" });

const statusOptions: AppSelectOption<StatusFilter>[] = [
  { value: null, label: "All" },
  { value: "working", label: "Working" },
  { value: "ready", label: "Done" },
  { value: "approved", label: "Published" },
  { value: "uploaded", label: "Ready to run" },
  { value: "failed", label: "Failed" },
];

const sortOptions: AppSelectOption<ReelSortField>[] = [
  { value: "updatedAt", label: "Last edited" },
  { value: "createdAt", label: "Created" },
];

const directionOptions: AppSelectOption<ReelSortDirection>[] = [
  { value: "desc", label: "Newest first" },
  { value: "asc", label: "Oldest first" },
];

const viewOptions: AppSelectOption<PageViewMode>[] = [
  { value: "grid", label: "Grid", icon: "lucide:layout-grid", tone: "neutral" },
  { value: "list", label: "List", icon: "lucide:list", tone: "primary" },
];

const uniqueTags = computed(() => {
  const tags = new Set<string>();

  for (const reel of props.reels) {
    for (const tag of reel.tags ?? []) {
      if (tag.trim() !== "") {
        tags.add(tag);
      }
    }
  }

  return [...tags].sort((left, right) => left.localeCompare(right));
});

const hasTags = computed(() => uniqueTags.value.length > 0);

const tagOptions = computed((): AppSelectOption<string | null>[] => [
  { value: null, label: "All" },
  ...uniqueTags.value.map((tag) => ({ value: tag, label: tag })),
]);

watch(uniqueTags, (tags) => {
  if (tagFilter.value && !tags.includes(tagFilter.value)) {
    tagFilter.value = null;
  }
});
</script>

<template>
  <div class="flex w-full min-w-0 items-center justify-between gap-3">
    <div class="flex min-w-0 items-center gap-2 overflow-x-auto">
      <AppSelect
        v-model="statusFilter"
        :options="statusOptions"
        placeholder="Status"
        aria-label="Filter by status"
        checkmark
      />

      <AppSelect
        v-if="hasTags"
        v-model="tagFilter"
        :options="tagOptions"
        placeholder="Tags"
        aria-label="Filter by tag"
        searchable
        search-placeholder="Type any tag"
        :min-width="240"
        :checkmark="true"
      />
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <AppSelect
        v-model="sortField"
        :options="sortOptions"
        aria-label="Sort reels"
        location="bottom end"
        :min-width="200"
        :close-on-select="false"
        checkmark
      >
        <template #footer>
          <v-divider class="my-1" />
          <AppSelectItem
            v-for="option in directionOptions"
            :key="option.value"
            :option="option"
            :active="sortDirection === option.value"
            @select="sortDirection = $event"
          />
        </template>
      </AppSelect>

      <AppSelect
        v-model="view"
        :options="viewOptions"
        aria-label="Change view"
        location="bottom end"
        :min-width="180"
        checkmark
      />
    </div>
  </div>
</template>
