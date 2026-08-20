<script setup lang="ts">
withDefaults(
  defineProps<{
    location?:
      | 'top'
      | 'bottom'
      | 'start'
      | 'end'
      | 'top start'
      | 'top end'
      | 'bottom start'
      | 'bottom end'
    closeOnContentClick?: boolean
    disabled?: boolean
  }>(),
  {
    location: 'top start',
    closeOnContentClick: true,
    disabled: false,
  },
)

const open = defineModel<boolean>({ default: false })
</script>

<template>
  <v-menu
    v-model="open"
    :location="location"
    :close-on-content-click="closeOnContentClick"
    :disabled="disabled"
    content-class="stage-menu"
  >
    <template #activator="{ props: menuProps }">
      <slot name="activator" :props="menuProps" />
    </template>

    <div class="stage-menu__panel">
      <slot />
    </div>
  </v-menu>
</template>
