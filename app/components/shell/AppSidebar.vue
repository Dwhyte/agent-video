<script setup lang="ts">
import { useDisplay } from "vuetify";

import AppSidebarNav from "~/components/shell/AppSidebarNav.vue";
import { APP_NAV_DRAWER_WIDTH } from "~/constants/appShell";

const drawerOpen = defineModel<boolean>({ default: false });

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);

watch(
  isDesktop,
  (desktop) => {
    drawerOpen.value = desktop;
  },
  { immediate: true },
);
</script>

<template>
  <v-navigation-drawer
    v-model="drawerOpen"
    order="1"
    class="app-sidenav surface-chrome-sidebar"
    :width="APP_NAV_DRAWER_WIDTH"
    :temporary="!isDesktop"
    :permanent="isDesktop"
    elevation="0"
  >
    <AppSidebarNav />
  </v-navigation-drawer>
</template>
