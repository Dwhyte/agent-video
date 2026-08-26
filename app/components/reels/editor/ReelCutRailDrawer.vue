<script setup lang="ts">
import { useDisplay } from "vuetify";

defineProps<{
  running: boolean;
}>();

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const activeTab = ref("cut-list");
</script>

<template>
  <v-navigation-drawer
    v-if="isDesktop"
    permanent
    location="right"
    order="2"
    :width="320"
    class="surface-chrome-panel-end"
  >
    <template #prepend>
      <div class="border-border border-b px-4 py-3">
        <div v-if="running" class="flex items-center gap-2">
          <span
            class="bg-success size-1.5 shrink-0 rounded-full"
            aria-hidden="true"
          />
          <h2 class="text-foreground m-0 text-sm font-semibold">On the cut</h2>
        </div>

        <template v-else>
          <v-tabs
            v-model="activeTab"
            density="compact"
            color="primary"
            class="reel-cut-rail-tabs"
          >
            <v-tab value="cut-list" class="text-none text-xs font-medium">
              Cut list
            </v-tab>
            <v-tab value="transcript" class="text-none text-xs font-medium">
              Transcript
            </v-tab>
          </v-tabs>
        </template>
      </div>
    </template>
  </v-navigation-drawer>
</template>
