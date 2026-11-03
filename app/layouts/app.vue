<script setup lang="ts">
import AppDock from "~/components/shell/AppDock.vue";
import AppRail from "~/components/shell/AppRail.vue";
import AppTopBar from "~/components/shell/AppTopBar.vue";
import StudioUploadProvider from "~/components/studio/StudioUploadProvider.vue";

useAppShell();

const { topBar } = useAppChrome();

const titleBar = computed(() =>
  topBar.value?.kind === "title" ? topBar.value : null,
);
</script>

<template>
  <StudioUploadProvider>
    <div class="flex min-h-svh bg-default text-default">
      <AppRail />
      <div class="flex min-w-0 flex-1 flex-col">
        <AppTopBar v-if="titleBar" :top-bar="titleBar" />
        <main class="min-h-0 flex-1 pb-28">
          <slot />
        </main>
      </div>
      <AppDock />
    </div>
  </StudioUploadProvider>
</template>
