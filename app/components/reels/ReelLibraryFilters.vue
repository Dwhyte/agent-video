<script setup lang="ts">
import type { ReelSortDirection, ReelSortField } from "~/lib/reel-labels";
import type { ReelSummary } from "~/types/reel";

type StatusFilter = string | null;

const props = defineProps<{
  reels: ReelSummary[];
}>();

const statusFilter = defineModel<StatusFilter>("status", { default: null });
const tagFilter = defineModel<string | null>("tag", { default: null });
const signatureFilter = defineModel<string | null>("signature", {
  default: null,
});
const sortField = defineModel<ReelSortField>("sortField", {
  default: "updatedAt",
});
const sortDirection = defineModel<ReelSortDirection>("sortDirection", {
  default: "desc",
});

const tagQuery = ref("");
const tagMenuOpen = ref(false);

const statusOptions: { value: StatusFilter; label: string }[] = [
  { value: null, label: "All reels" },
  { value: "working", label: "Working" },
  { value: "ready", label: "Done" },
  { value: "approved", label: "Published" },
  { value: "uploaded", label: "Ready to run" },
  { value: "failed", label: "Failed" },
];

const sortOptions: { value: ReelSortField; label: string }[] = [
  { value: "updatedAt", label: "Modified at" },
  { value: "createdAt", label: "Created at" },
  { value: "size", label: "Size" },
];

const statusLabel = computed(
  () =>
    statusOptions.find((option) => option.value === statusFilter.value)
      ?.label ?? "All reels",
);

const tagLabel = computed(() => tagFilter.value ?? "Any tag");

const signatureLabel = computed(
  () => signatureFilter.value ?? "Any signature",
);

const sortLabel = computed(
  () =>
    sortOptions.find((option) => option.value === sortField.value)?.label ??
    "Modified at",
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

const visibleTags = computed(() => {
  const needle = tagQuery.value.trim().toLowerCase();

  if (needle === "") {
    return uniqueTags.value;
  }

  return uniqueTags.value.filter((tag) =>
    tag.toLowerCase().includes(needle),
  );
});

const uniqueSignatures = computed(() => {
  const labels = new Set<string>();

  for (const reel of props.reels) {
    if (reel.signatureLabel) {
      labels.add(reel.signatureLabel);
    }
  }

  return [...labels].sort((left, right) => left.localeCompare(right));
});

function selectTag(tag: string | null): void {
  tagFilter.value = tag;
  tagMenuOpen.value = false;
}

function toggleSortDirection(): void {
  sortDirection.value = sortDirection.value === "desc" ? "asc" : "desc";
}
</script>

<template>
  <div class="flex w-full min-w-0 items-center justify-between gap-3">
    <div class="flex min-w-0 items-center gap-1.5 overflow-x-auto">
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
            <template #prepend>
              <v-icon icon="lucide:tag" size="16" />
            </template>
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
                Any tag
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
            aria-label="Filter by signature"
          >
            <template #prepend>
              <v-icon icon="tabler:signature" size="16" />
            </template>
            {{ signatureLabel }}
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
              rounded="lg"
              class="mx-1 my-0.5"
              :active="signatureFilter === null"
              @click="signatureFilter = null"
            >
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    signatureFilter === null
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                Any signature
              </v-list-item-title>
            </v-list-item>
            <v-list-item
              v-for="label in uniqueSignatures"
              :key="label"
              rounded="lg"
              class="mx-1 my-0.5"
              :active="signatureFilter === label"
              @click="signatureFilter = label"
            >
              <v-list-item-title class="flex items-center gap-4">
                <v-icon
                  icon="lucide:check"
                  :class="
                    signatureFilter === label
                      ? 'text-primary opacity-100'
                      : 'text-inherit opacity-0'
                  "
                  size="16"
                />
                {{ label }}
              </v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card>
      </v-menu>
    </div>

    <div class="flex shrink-0 items-center gap-0.5">
      <v-btn
        icon
        variant="text"
        rounded="lg"
        density="comfortable"
        class="text-muted-foreground"
        :aria-label="
          sortDirection === 'desc' ? 'Sort descending' : 'Sort ascending'
        "
        @click="toggleSortDirection"
      >
        <v-icon
          :icon="
            sortDirection === 'desc' ? 'lucide:arrow-down' : 'lucide:arrow-up'
          "
          size="16"
        />
      </v-btn>

      <v-menu
        location="bottom end"
        offset="6"
        :close-on-content-click="false"
        attach="#app"
      >
        <template #activator="{ props: activatorProps }">
          <v-btn
            v-bind="activatorProps"
            variant="text"
            rounded="lg"
            density="comfortable"
            class="text-muted-foreground font-normal"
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
          </v-list>
        </v-card>
      </v-menu>
    </div>
  </div>
</template>

<style scoped>
.reel-filter-pill {
  color: var(--muted-foreground);
  border-color: var(--border) !important;
}

:deep(.v-list-item) {
  border-radius: 8px;
}
</style>
