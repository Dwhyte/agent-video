<script setup lang="ts">
import AppActionButton from '~/components/AppActionButton.vue'

withDefaults(
  defineProps<{
    disabled?: boolean
    loading?: boolean
    type?: 'button' | 'submit'
    block?: boolean
  }>(),
  {
    type: 'button',
    block: true,
  },
)
</script>

<template>
  <AppActionButton
    :type="type"
    :disabled="disabled"
    :loading="loading"
    :block="block"
  >
    <slot />
  </AppActionButton>
</template>
