<script setup lang="ts">
import AppBottomNav from "~/components/shell/AppBottomNav.vue";
import AppNeedsYou from "~/components/shell/AppNeedsYou.vue";
import AppNewProject from "~/components/shell/AppNewProject.vue";
import AppRail from "~/components/shell/AppRail.vue";
import AppToaster from "~/components/AppToaster.vue";
import AppTopBar from "~/components/shell/AppTopBar.vue";
import ProjectDraftShell from "~/components/shell/ProjectDraftShell.vue";
import StudioUploadProvider from "~/components/studio/StudioUploadProvider.vue";
import { useProjectDraftStore } from "~/stores/projectDraft";

useAppShell();

const { topBar, hydrateProjectView } = useAppChrome();
const draft = useProjectDraftStore();

const titleBar = computed(() => {
  const bar = topBar.value;

  if (!bar || bar.kind === "hidden" || bar.kind === "player") {
    return null;
  }

  return bar;
});
const projectPage = computed(() => topBar.value?.kind === "project" || topBar.value?.kind === "player");

function leaveDraft(): void {
  draft.clear();
}

onMounted(() => {
  hydrateProjectView();
});
</script>

<template>
  <StudioUploadProvider>
    <div class="flex min-h-svh bg-page text-fg">
      <!-- The review player is full screen: no rail. -->
      <AppRail v-if="topBar?.kind !== 'player'" />
      <div class="flex min-w-0 flex-1 flex-col">
        <header
          v-if="draft.visible"
          class="flex h-11 shrink-0 items-center gap-2 border-b border-subtle bg-page px-5"
        >
          <button
            type="button"
            class="text-sm font-semibold text-fg"
            @click="leaveDraft"
          >
            Projects
          </button>
          <span class="text-sm text-fg-4">/</span>
          <span class="min-w-0 truncate text-sm font-semibold text-fg">
            {{ draft.name }}
          </span>
        </header>
        <AppTopBar v-else-if="titleBar" :top-bar="titleBar" />
        <AppToaster />
        <main
          class="relative min-h-0 flex-1 md:pb-0"
          :class="projectPage ? 'pb-0' : 'pb-[calc(44px+env(safe-area-inset-bottom,0px))]'"
        >
          <slot />
          <ProjectDraftShell v-if="draft.visible" />
        </main>
      </div>
      <AppBottomNav v-if="!draft.visible && !projectPage" />
      <AppNewProject />
      <AppNeedsYou />
    </div>
  </StudioUploadProvider>
</template>
