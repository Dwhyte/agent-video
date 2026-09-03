<script setup lang="ts">
import { Toaster } from 'vue-sonner'
</script>

<template>
  <Teleport to="body">
    <Toaster
      class="app-toaster"
      position="bottom-right"
      rich-colors
      close-button
      :offset="96"
    />
  </Teleport>
</template>
