<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";

const props = withDefaults(
  defineProps<{
    icon?: string | boolean;
    iconClass?: string;
    prependIcon?: string;
    appendIcon?: string;
    variant?: "text" | "flat" | "outlined" | "tonal" | "plain" | "elevated";
    density?: "default" | "comfortable" | "compact";
    size?: string | number;
    rounded?: string | number | boolean;
    color?: string;
    disabled?: boolean;
    loading?: boolean;
    type?: "button" | "submit";
    ariaLabel?: string;
    block?: boolean;
    muted?: boolean;
  }>(),
  {
    variant: "flat",
    density: "default",
    rounded: "lg",
    type: "button",
    iconClass: "size-4",
    muted: false,
    block: false,
  },
);

const iconName = computed(() => (typeof props.icon === "string" ? props.icon : null));
const isIconButton = computed(() => Boolean(props.icon));
</script>

<template>
  <v-btn
    :icon="isIconButton || undefined"
    :prepend-icon="prependIcon"
    :append-icon="appendIcon"
    :variant="variant"
    :density="density"
    :size="size"
    :rounded="rounded"
    :color="color"
    :disabled="disabled"
    :loading="loading"
    :type="type"
    :block="block"
    :aria-label="ariaLabel"
    class="app-button"
    :class="{ 'app-button--muted': muted }"
  >
    <IconifyIcon v-if="iconName" :name="iconName" :class="iconClass" />
    <slot v-else />
  </v-btn>
</template>

<style scoped>
.app-button--muted {
  color: var(--muted-faint);
  transition: color 120ms ease;
}

.app-button--muted:hover:not(:disabled),
.app-button--muted:focus-visible {
  color: var(--foreground);
}

.app-button--muted :deep(.v-icon),
.app-button--muted :deep(svg) {
  color: inherit;
}

.app-button--muted :deep(.v-btn__overlay),
.app-button--muted :deep(.v-btn__underlay) {
  opacity: 0;
}
</style>
