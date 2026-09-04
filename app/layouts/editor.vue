<script setup lang="ts">
import AppDesktopHeader from "~/components/shell/AppDesktopHeader.vue";
import AppShellOverlays from "~/components/shell/AppShellOverlays.vue";
import { useAppShell } from "~/composables/useAppShell";
import { APP_OPEN_NAV_KEY } from "~/constants/appShell";

useAppShell();

const navOpen = ref(false);
const mainScrollRef = ref<HTMLElement | null>(null);
const route = useRoute();

watch(
  () => route.path,
  () => {
    mainScrollRef.value?.scrollTo({ top: 0 });
    navOpen.value = false;
  },
);

function openNav(): void {
  navOpen.value = true;
}

provide(APP_OPEN_NAV_KEY, openNav);
</script>

<template>
  <v-app id="app" class="app-layout h-svh overflow-hidden">
    <AppDesktopHeader v-model:nav-open="navOpen" nav-as-menu />

    <v-main class="app-main-canvas flex h-dvh flex-col overflow-hidden">
      <div
        ref="mainScrollRef"
        class="relative flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <slot />
      </div>
    </v-main>

    <AppShellOverlays />
  </v-app>
</template>
