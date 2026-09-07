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
    class="border-r shadow-[0_1px_0_rgb(26_26_34/0.06),0_2px_8px_rgb(26_26_34/0.04)]"
    :width="APP_NAV_DRAWER_WIDTH"
    :temporary="!isDesktop"
    :permanent="isDesktop"
    flat
    color="#F9FAFB"
  >
    <AppSidebarNav />
  </v-navigation-drawer>
</template>
