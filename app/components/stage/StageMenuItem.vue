<script setup lang="ts">
import IconifyIcon from '~/components/IconifyIcon.vue'

defineProps<{
  icon: string
  label: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  select: []
}>()
</script>

<template>
  <button
    type="button"
    class="stage-menu-item"
    :disabled="disabled"
    @click="emit('select')"
  >
    <span class="stage-menu-item__icon">
      <IconifyIcon :name="icon" class="size-4" />
    </span>
    <span class="stage-menu-item__label">{{ label }}</span>
  </button>
</template>
