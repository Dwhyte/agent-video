<script setup lang="ts">
import AppBottomNav from "~/components/shell/AppBottomNav.vue";
import StudioUploadProvider from "~/components/studio/StudioUploadProvider.vue";
</script>

<template>
  <StudioUploadProvider>
    <div class="flex min-h-svh flex-col bg-[var(--ui-bg)] text-[var(--ui-text)]">
      <main class="flex min-h-0 flex-1 flex-col pb-24">
        <slot />
      </main>
      <AppBottomNav />
    </div>
  </StudioUploadProvider>
</template>
