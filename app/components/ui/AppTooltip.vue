<script setup lang="ts">
import AppButton from "~/components/ui/AppButton.vue";
import AppFloatingSurface from "~/components/ui/AppFloatingSurface.vue";
import type { AppFloatingLocation } from "~/composables/useTippyFloating";

const open = ref(false);

const props = withDefaults(
  defineProps<{
    text?: string;
    location?: "top" | "bottom" | "start" | "end";
    disabled?: boolean;
    openDelay?: number;
    closeDelay?: number;
    openOnClick?: boolean;
    ariaLabel?: string;
  }>(),
  {
    location: "top",
    disabled: false,
    openDelay: 350,
    closeDelay: 80,
    openOnClick: false,
    ariaLabel: "More information",
  },
);

const floatingLocation = computed(
  (): AppFloatingLocation => props.location,
);

const trigger = computed(() =>
  props.openOnClick ? ("click" as const) : ("mouseenter focus" as const),
);
</script>

<template>
  <AppFloatingSurface
    v-model="open"
    :location="floatingLocation"
    :trigger="trigger"
    theme="app-tooltip"
    :interactive="false"
    :offset="8"
    :disabled="disabled"
    :open-delay="openDelay"
    :close-delay="closeDelay"
    :hide-on-click="openOnClick"
    :exclusive="false"
  >
    <template #trigger="{ props: activatorProps }">
      <slot name="activator" v-bind="activatorProps">
        <AppButton
          v-bind="activatorProps"
          class="app-tooltip-trigger"
          icon="famicons:information-circle-sharp"
          variant="text"
          density="compact"
          muted
          size="x-small"
          :aria-label="ariaLabel"
        />
      </slot>
    </template>

    <template #content>
      <div class="app-tooltip__body" role="tooltip">
        <slot>{{ text }}</slot>
      </div>
    </template>
  </AppFloatingSurface>
</template>

<style scoped>
:deep(.app-tooltip-trigger) {
  width: 16px;
  height: 16px;
  min-width: 16px;
  min-height: 16px;
  padding: 0;
}

:deep(.app-tooltip-trigger svg) {
  width: 16px;
  height: 16px;
}
</style>
