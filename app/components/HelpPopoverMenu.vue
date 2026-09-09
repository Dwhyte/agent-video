<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import AppFloatingSurface from "~/components/ui/AppFloatingSurface.vue";
import type { AppFloatingLocation } from "~/composables/useTippyFloating";

withDefaults(
  defineProps<{
    ariaLabel?: string;
    icon?: string;
    maxWidth?: number | string;
    location?: AppFloatingLocation;
  }>(),
  {
    ariaLabel: "Help",
    icon: "material-symbols:help-outline-rounded",
    maxWidth: 320,
    location: "bottom end",
  },
);

const open = ref(false);
</script>

<template>
  <AppFloatingSurface
    v-model="open"
    :location="location"
    :offset="6"
  >
    <template #trigger="{ props: menuProps }">
      <button
        type="button"
        v-bind="menuProps"
        class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-(--auth-muted) hover:bg-muted"
        :aria-label="ariaLabel"
      >
        <IconifyIcon :name="icon" class="size-5" />
      </button>
    </template>

    <template #content>
      <div
        class="overflow-hidden rounded-2xl border border-border bg-popover py-4 shadow-overlay"
        :style="{ maxWidth: typeof maxWidth === 'number' ? `${maxWidth}px` : maxWidth }"
      >
        <div class="px-4">
          <slot />
        </div>
      </div>
    </template>
  </AppFloatingSurface>
</template>
