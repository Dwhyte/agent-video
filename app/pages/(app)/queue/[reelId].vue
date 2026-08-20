<script setup lang="ts">
definePageMeta({
  layout: 'app',
  middleware: ['auth'],
})

const route = useRoute()

await navigateTo(`/reels/${route.params.reelId}`, { replace: true })
</script>

<template>
  <div />
</template>
