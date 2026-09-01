<script setup lang="ts">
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

const tagQuery = ref("");
const tagMenuOpen = ref(false);

const statusOptions: { value: StatusFilter; label: string }[] = [
  { value: null, label: "All" },
  { value: "working", label: "Working" },
  { value: "ready", label: "Done" },
  { value: "approved", label: "Published" },
  { value: "uploaded", label: "Ready to run" },
  { value: "failed", label: "Failed" },
];

const sortOptions: { value: ReelSortField; label: string }[] = [
  { value: "updatedAt", label: "Last edited" },
  { value: "createdAt", label: "Created" },
];

const directionOptions: { value: ReelSortDirection; label: string }[] = [
  { value: "desc", label: "Newest first" },
  { value: "asc", label: "Oldest first" },
];

const statusLabel = computed(() => {
  if (statusFilter.value === null) {
    return "Status";
  }

  return (
    statusOptions.find((option) => option.value === statusFilter.value)
      ?.label ?? "Status"
  );
});

const tagLabel = computed(() => tagFilter.value ?? "Tags");

const sortLabel = computed(
  () =>
    sortOptions.find((option) => option.value === sortField.value)?.label ??
    "Last edited",
);

const viewOptions: { value: PageViewMode; label: string }[] = [
  { value: "grid", label: "Grid" },
  { value: "list", label: "List" },
];

const viewLabel = computed(
  () =>
    viewOptions.find((option) => option.value === view.value)?.label ?? "List",
);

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

const visibleTags = computed(() => {
  const needle = tagQuery.value.trim().toLowerCase();

  if (needle === "") {
    return uniqueTags.value;
  }

  return uniqueTags.value.filter((tag) =>
    tag.toLowerCase().includes(needle),
  );
});

watch(uniqueTags, (tags) => {
  if (tagFilter.value && !tags.includes(tagFilter.value)) {
    tagFilter.value = null;
  }
});

function selectTag(tag: string | null): void {
  tagFilter.value = tag;
  tagMenuOpen.value = false;
}
</script>

<template>
  <div class="flex w-full min-w-0 items-center justify-between gap-3">
    <div class="flex min-w-0 items-center gap-2 overflow-x-auto">
      <v-menu
        location="bottom start"
        offset="6"
        :close-on-content-click="false"
        attach="#app"
      >
        <template #activator="{ props: activatorProps }">
          <v-btn
            v-bind="activatorProps"
            variant="tonal"
            rounded="lg"
            density="comfortable"
            class="reel-filter-pill shrink-0"
            aria-label="Filter by status"
          >
            {{ statusLabel }}
            <template #append>
              <v-icon icon="lucide:chevron-down" size="16" />
            </template>
          </v-btn>
        </template>

        <v-card flat rounded="lg" min-width="220" class="overflow-hidden">
          <v-list
            class="bg-transparent px-0! py-2"
            density="compact"
            color="primary"
            nav
            :lines="false"
          >
            <v-list-item
              v-for="option in statusOptions"
              :key="String(option.value)"
              rounded="lg"
              class="mx-1 my-0.5"
              :active="statusFilter === option.value"
              @click="statusFilter = option.value"
            >
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    statusFilter === option.value
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                {{ option.label }}
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card>
      </v-menu>

      <v-menu
        v-if="hasTags"
        v-model="tagMenuOpen"
        location="bottom start"
        offset="6"
        :close-on-content-click="false"
        attach="#app"
      >
        <template #activator="{ props: activatorProps }">
          <v-btn
            v-bind="activatorProps"
            variant="tonal"
            rounded="lg"
            density="comfortable"
            class="reel-filter-pill shrink-0"
            aria-label="Filter by tag"
          >
            {{ tagLabel }}
            <template #append>
              <v-icon icon="lucide:chevron-down" size="16" />
            </template>
          </v-btn>
        </template>

        <v-card flat rounded="lg" min-width="240" class="overflow-hidden">
          <div class="px-1 py-2">
            <v-text-field
              v-model="tagQuery"
              placeholder="Type any tag"
              variant="underlined"
              flat
              density="compact"
              hide-details
              single-line
              persistent-placeholder
              rounded="lg"
              center-affix
            >
              <template #prepend-inner>
                <v-icon icon="lucide:search" size="16" />
              </template>
            </v-text-field>
          </div>
          <v-list
            class="bg-transparent px-0! py-2"
            density="compact"
            color="primary"
            nav
            :lines="false"
          >
            <v-list-item
              rounded="lg"
              class="mx-1 my-0.5"
              :active="tagFilter === null"
              @click="selectTag(null)"
            >
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    tagFilter === null
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                All
              </v-list-item-title>
            </v-list-item>
            <v-list-item
              v-for="tag in visibleTags"
              :key="tag"
              rounded="lg"
              class="mx-1 my-0.5"
              :active="tagFilter === tag"
              @click="selectTag(tag)"
            >
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    tagFilter === tag
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                {{ tag }}
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card>
      </v-menu>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <v-menu
        location="bottom end"
        offset="6"
        :close-on-content-click="false"
        attach="#app"
      >
        <template #activator="{ props: activatorProps }">
          <v-btn
            v-bind="activatorProps"
            variant="tonal"
            rounded="lg"
            density="comfortable"
            class="reel-filter-pill shrink-0"
            aria-label="Sort reels"
          >
            {{ sortLabel }}
            <template #append>
              <v-icon icon="lucide:chevron-down" size="16" />
            </template>
          </v-btn>
        </template>

        <v-card flat rounded="lg" min-width="200" class="overflow-hidden">
          <v-list
            class="bg-transparent px-0! py-2"
            density="compact"
            color="primary"
            nav
            :lines="false"
          >
            <v-list-item
              v-for="option in sortOptions"
              :key="option.value"
              rounded="lg"
              class="mx-1 my-0.5"
              :active="sortField === option.value"
              @click="sortField = option.value"
            >
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    sortField === option.value
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                {{ option.label }}
              </v-list-item-title>
            </v-list-item>
            <v-divider class="my-1" />
            <v-list-item
              v-for="option in directionOptions"
              :key="option.value"
              rounded="lg"
              class="mx-1 my-0.5"
              :active="sortDirection === option.value"
              @click="sortDirection = option.value"
            >
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    sortDirection === option.value
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                {{ option.label }}
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card>
      </v-menu>

      <v-menu
        location="bottom end"
        offset="6"
        attach="#app"
      >
        <template #activator="{ props: activatorProps }">
          <v-btn
            v-bind="activatorProps"
            variant="tonal"
            rounded="lg"
            density="comfortable"
            class="reel-filter-pill shrink-0"
            aria-label="Change view"
          >
            {{ viewLabel }}
            <template #append>
              <v-icon icon="lucide:chevron-down" size="16" />
            </template>
          </v-btn>
        </template>

        <v-card flat rounded="lg" min-width="180" class="overflow-hidden">
          <v-list
            class="bg-transparent px-0! py-2"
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
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    view === option.value
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                {{ option.label }}
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card>
      </v-menu>
    </div>
  </div>
</template>

<style scoped>
.reel-filter-pill {
  color: var(--muted-foreground);
}

:deep(.v-list-item) {
  border-radius: 8px;
}
</style>
