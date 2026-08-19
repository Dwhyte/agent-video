<script setup lang="ts">
withDefaults(
  defineProps<{
    ariaLabel?: string
    icon?: string
    maxWidth?: number | string
    location?: 'top' | 'bottom' | 'start' | 'end' | 'top start' | 'top end' | 'bottom start' | 'bottom end'
  }>(),
  {
    ariaLabel: 'Help',
    icon: 'material-symbols:help-outline-rounded',
    maxWidth: 320,
    location: 'bottom end',
  },
)
</script>

<template>
  <v-menu
    :location="location"
    :close-on-content-click="false"
    :max-width="maxWidth"
  >
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        :icon="icon"
        variant="text"
        rounded="lg"
        density="comfortable"
        class="shrink-0 text-(--auth-muted)"
        :aria-label="ariaLabel"
      />
    </template>

    <v-card class="rounded-2xl" variant="outlined">
      <v-card-text class="py-4">
        <slot />
      </v-card-text>
    </v-card>
  </v-menu>
</template>
