<script setup lang="ts">
definePageMeta({
  layout: "app",
  middleware: ["auth"],
});
</script>

<template>
  <div class="flex flex-1 items-center justify-center px-6">
    <p class="text-center text-lg text-[var(--ui-text-muted)]">
      Your reels will show up here.
    </p>
  </div>
</template>
