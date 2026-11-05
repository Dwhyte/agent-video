<script setup lang="ts">
const { message, visible } = useSnackbar();
</script>

<template>
  <div
    v-if="visible"
    class="flex h-14 shrink-0 items-start justify-center pt-3"
  >
    <p
      class="flex h-9 max-w-[calc(100%-2rem)] items-center rounded-full bg-black px-4 text-sm font-medium text-white shadow-[0_8px_28px_rgba(0,0,0,0.28)] ring-1 ring-white/12"
    >
      <span class="truncate">{{ message }}</span>
    </p>
  </div>
</template>
