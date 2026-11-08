<script setup lang="ts">
import { addIcon, Icon as IconifyIconComponent } from '@iconify/vue'

// The play mark's inner fill reads --play-fill / --play-fill-opacity, so a hovered card can fill it blue.
addIcon('andrsrxn:play', {
  width: 24,
  height: 24,
  body: '<g fill="none"><path style="fill:var(--play-fill,currentColor);opacity:var(--play-fill-opacity,.2);transition:fill .3s ease,opacity .3s ease" d="M4.24 10.83c0-4.74 0-7.11 1.53-7.97s3.55.38 7.6 2.85l1.91 1.17c3.75 2.3 5.62 3.44 5.62 5.12s-1.87 2.83-5.62 5.12l-1.91 1.17C9.32 20.76 7.3 22 5.77 21.14s-1.53-3.23-1.53-7.97z"/><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4.24 10.83c0-4.74 0-7.11 1.53-7.97s3.55.38 7.6 2.85l1.91 1.17c3.75 2.3 5.62 3.44 5.62 5.12s-1.87 2.83-5.62 5.12l-1.91 1.17C9.32 20.76 7.3 22 5.77 21.14s-1.53-3.23-1.53-7.97z"/></g>',
})

const props = defineProps<{
  name: string
  class?: string
}>()
</script>

<template>
  <IconifyIconComponent :icon="props.name" :class="props.class" />
</template>
