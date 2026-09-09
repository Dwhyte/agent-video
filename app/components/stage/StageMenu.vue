<script setup lang="ts">
import AppFloatingSurface from "~/components/ui/AppFloatingSurface.vue";
import type { AppFloatingLocation } from "~/composables/useTippyFloating";

withDefaults(
  defineProps<{
    location?: AppFloatingLocation;
    closeOnContentClick?: boolean;
    disabled?: boolean;
  }>(),
  {
    location: "top start",
    closeOnContentClick: true,
    disabled: false,
  },
);

const open = defineModel<boolean>({ default: false });
</script>

<template>
  <AppFloatingSurface
    v-model="open"
    :location="location"
    :hide-on-click="closeOnContentClick"
    :disabled="disabled"
  >
    <template #trigger="{ props: menuProps }">
      <slot name="activator" :props="menuProps" />
    </template>

    <template #content>
      <div class="stage-menu__panel">
        <slot />
      </div>
    </template>
  </AppFloatingSurface>
</template>
