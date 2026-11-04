<script setup lang="ts">
import AppBottomNav from "~/components/shell/AppBottomNav.vue";
import AppNeedsYou from "~/components/shell/AppNeedsYou.vue";
import AppNewProject from "~/components/shell/AppNewProject.vue";
import AppRail from "~/components/shell/AppRail.vue";
import AppTopBar from "~/components/shell/AppTopBar.vue";
import StudioUploadProvider from "~/components/studio/StudioUploadProvider.vue";

useAppShell();

const { topBar, hydrateProjectView } = useAppChrome();

const titleBar = computed(() =>
  topBar.value?.kind === "title" ? topBar.value : null,
);

onMounted(() => {
  hydrateProjectView();
});
</script>

<template>
  <StudioUploadProvider>
    <div class="dark flex min-h-svh bg-[#0a0a0a] text-[#fafafa]">
      <AppRail />
      <div class="flex min-w-0 flex-1 flex-col">
        <AppTopBar v-if="titleBar" :top-bar="titleBar" />
        <main class="min-h-0 flex-1 pb-[calc(44px+env(safe-area-inset-bottom,0px))] md:pb-0">
          <slot />
        </main>
      </div>
      <AppBottomNav />
      <AppNewProject />
      <AppNeedsYou />
    </div>
  </StudioUploadProvider>
</template>
