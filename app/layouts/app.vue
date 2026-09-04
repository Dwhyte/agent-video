<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppBottomNav from "~/components/shell/AppBottomNav.vue";
import AppDesktopHeader from "~/components/shell/AppDesktopHeader.vue";
import AppShellOverlays from "~/components/shell/AppShellOverlays.vue";
import AppSidebar from "~/components/shell/AppSidebar.vue";
import { useAppShell } from "~/composables/useAppShell";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { APP_OPEN_NAV_KEY } from "~/constants/appShell";

useAppShell();

const drawerOpen = ref(false);
const route = useRoute();
const display = useDisplay();
const { openUploadDialog } = useCreateSheet();
const isDesktop = computed(() => display.mdAndUp.value);
const hideAppHeader = computed(() => route.meta.hideAppHeader === true);
const mainScrollRef = ref<HTMLElement | null>(null);

watch(
  () => route.path,
  () => {
    mainScrollRef.value?.scrollTo({ top: 0 });

    if (!isDesktop.value) {
      drawerOpen.value = false;
    }
  },
);

function openNav(): void {
  drawerOpen.value = true;
}

provide(APP_OPEN_NAV_KEY, openNav);
</script>

<template>
  <v-app id="app" class="app-layout h-svh overflow-hidden">
    <AppDesktopHeader v-if="!hideAppHeader" @open-nav="openNav" />
    <AppSidebar v-model="drawerOpen" />

    <v-main class="app-main-canvas flex h-dvh flex-col overflow-hidden">
      <div
        ref="mainScrollRef"
        class="relative flex min-h-0 flex-1 flex-col overflow-y-auto pb-bottom-nav"
      >
        <slot />
      </div>
    </v-main>

    <AppBottomNav @open-nav="openNav" @open-create="openUploadDialog" />
    <AppShellOverlays />
  </v-app>
</template>
