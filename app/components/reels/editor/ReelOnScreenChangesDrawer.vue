<script setup lang="ts">
import { useDisplay } from "vuetify";

defineProps<{
  running: boolean;
}>();

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
</script>

<template>
  <v-navigation-drawer
    v-if="isDesktop"
    permanent
    location="left"
    order="2"
    :width="272"
    class="surface-chrome-sidebar"
  >
    <template #prepend>
      <div class="border-border border-b px-4 py-3">
        <p
          class="text-muted-foreground text-[11px] font-semibold tracking-wide uppercase"
        >
          On-Screen Changes
        </p>
        <p v-if="running" class="text-muted-foreground mt-1 text-xs leading-snug">
          The editor is placing them now. They'll be selectable when the run
          lands.
        </p>
        <p v-else class="text-muted-foreground mt-1 text-xs leading-snug">
          Captions and overlays for the current cut appear here.
        </p>
      </div>
    </template>
  </v-navigation-drawer>
</template>
