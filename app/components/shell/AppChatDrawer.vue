<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useDisplay } from "vuetify";

import ActivityPanel from "~/components/shell/ActivityPanel.vue";

const DRAWER_WIDTH = 450;

const route = useRoute();
const drawerOpen = ref(false);
const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const enabled = computed(() => route.meta.appPanelEnd === "assistant");

function syncDrawerOpenState(): void {
  if (!enabled.value || !isDesktop.value) {
    drawerOpen.value = false;

    return;
  }

  drawerOpen.value = true;
}

watch([enabled, isDesktop], syncDrawerOpenState, { immediate: true });
</script>

<template>
  <v-navigation-drawer
    v-if="enabled"
    v-model="drawerOpen"
    location="end"
    order="1"
    class="app-chat-drawer surface-chrome-panel-end"
    :width="DRAWER_WIDTH"
    :temporary="!isDesktop"
    disable-resize-watcher
  >
    <ActivityPanel />
  </v-navigation-drawer>
</template>
