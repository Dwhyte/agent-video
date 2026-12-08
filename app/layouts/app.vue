<script setup lang="ts">
import AppNeedsYou from "~/components/shell/AppNeedsYou.vue";
import AppNewProject from "~/components/shell/AppNewProject.vue";
import AppToaster from "~/components/AppToaster.vue";
import AppTopBar from "~/components/shell/AppTopBar.vue";
import MobileMenu from "~/components/shell/MobileMenu.vue";
import MobileTray from "~/components/shell/MobileTray.vue";
import UploadTrayDrawer from "~/components/shell/UploadTrayDrawer.vue";
import StudioUploadProvider from "~/components/studio/StudioUploadProvider.vue";
import { useProjectDraftStore } from "~/stores/projectDraft";

useAppShell();

const { topBar } = useAppChrome();
const draft = useProjectDraftStore();

const bar = computed(() => {
  const value = topBar.value;
  return value && (value.kind === "home" || value.kind === "settings") ? value : null;
});
// Phone: the floating menu · search pill and blue + on Home only.
const showTray = computed(() => topBar.value?.kind === "home");
</script>

<template>
  <StudioUploadProvider>
    <div class="flex min-h-svh flex-col bg-page text-fg">
      <AppTopBar v-if="bar" :top-bar="bar" />
      <AppToaster />
      <main
        class="relative min-h-0 flex-1 md:pb-0"
        :class="showTray ? 'pb-[calc(max(20px,env(safe-area-inset-bottom,0px))+84px)]' : 'pb-0'"
      >
        <slot />
      </main>
      <MobileTray v-if="showTray" />
      <MobileMenu />
      <AppNewProject />
      <UploadTrayDrawer v-if="draft.visible" />
      <AppNeedsYou />
    </div>
  </StudioUploadProvider>
</template>
