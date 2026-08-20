<script setup lang="ts">
import AdaptiveOverlay from '~/components/adaptive/AdaptiveOverlay.vue'
import CreateActionMenu from '~/components/create/CreateActionMenu.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'

const { menuOpen } = useCreateSheet()
</script>

<template>
  <AdaptiveOverlay v-model="menuOpen" title="New" size="full">
    <CreateActionMenu />
  </AdaptiveOverlay>
</template>
