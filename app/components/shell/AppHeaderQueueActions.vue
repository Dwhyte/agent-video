<script setup lang="ts">
const query = defineModel<string>('query', { default: '' })
const view = defineModel<'list' | 'grid'>('view', { default: 'list' })
const status = defineModel<string | null>('status', { default: null })

const viewOptions = [
  { title: 'List', value: 'list' },
  { title: 'Grid', value: 'grid' },
] as const

const statusOptions = [
  { title: 'All statuses', value: null },
  { title: 'Ready to run', value: 'uploaded' },
  { title: 'Ready', value: 'ready' },
  { title: 'Processing', value: 'processing' },
  { title: 'Published', value: 'approved' },
  { title: 'Failed', value: 'failed' },
] as const

const viewLabel = computed(() => (view.value === 'grid' ? 'Grid' : 'List'))
</script>

<template>
  <div class="flex items-center gap-1.5">
    <v-text-field
      v-model="query"
      class="app-header-filter-field w-[184px]"
      placeholder="Filter reels"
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

    <v-menu location="bottom end" offset="6" :close-on-content-click="true" attach="#app">
      <template #activator="{ props: activatorProps }">
        <v-btn
          v-bind="activatorProps"
          icon
          variant="text"
          rounded="lg"
          density="comfortable"
          aria-label="Filter by status"
        >
          <v-icon icon="lucide:list-filter" size="18" />
        </v-btn>
      </template>

      <v-card flat rounded="lg" min-width="220" class="overflow-hidden">
        <v-list class="bg-transparent p-0!" density="compact" color="primary" nav :lines="false">
          <v-list-item
            v-for="option in statusOptions"
            :key="option.title"
            rounded="lg"
            class="mx-1 my-0.5"
            :active="status === option.value"
            @click="status = option.value"
          >
            <v-list-item-title>{{ option.title }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-card>
    </v-menu>

    <v-menu location="bottom end" offset="6" :close-on-content-click="true" attach="#app">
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
        <v-list class="bg-transparent p-0!" density="compact" color="primary" nav :lines="false">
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
