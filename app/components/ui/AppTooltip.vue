<script setup lang="ts">
import AppButton from "~/components/ui/AppButton.vue";

withDefaults(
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
</script>

<template>
  <v-menu
    :location="location"
    :disabled="disabled"
    open-on-hover
    :open-on-click="openOnClick"
    :open-delay="openDelay"
    :close-delay="closeDelay"
    :close-on-content-click="false"
    :min-width="0"
    offset="8"
    attach="#app"
    content-class="app-tooltip"
    transition="app-tooltip"
  >
    <template #activator="{ props: activatorProps }">
      <slot name="activator" v-bind="activatorProps">
        <AppButton
          v-bind="activatorProps"
          class="app-tooltip-trigger"
          icon="famicons:information-circle-sharp"
          variant="text"
          density="compact"
          muted
          size="x-small"
          :ripple="false"
          :aria-label="ariaLabel"
        />
      </slot>
    </template>

    <div class="app-tooltip__body" role="tooltip">
      <slot>{{ text }}</slot>
    </div>
  </v-menu>
</template>

<style>
.app-tooltip-trigger.v-btn {
  width: 16px;
  height: 16px;
  min-width: 16px;
  min-height: 16px;
  padding: 0;
}

.app-tooltip-trigger .v-icon {
  width: 16px;
  height: 16px;
  font-size: 16px;
}

.v-overlay__content.app-tooltip {
  width: max-content;
  min-width: 0;
  max-width: 220px;
  overflow: hidden;
  border: none;
  border-radius: 12px;
  background: var(--shell-ink);
  padding: 0;
  box-shadow:
    0 1px 2px rgb(0 0 0 / 0.4),
    0 8px 24px rgb(0 0 0 / 0.25);
}

.app-tooltip__body {
  width: max-content;
  max-width: 220px;
  max-height: 168px;
  overflow-y: auto;
  padding: 10px 12px;
  font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: -0.005em;
  line-height: 1.45;
  text-wrap: pretty;
  overflow-wrap: break-word;
  color: var(--paper);
  scrollbar-width: thin;
  scrollbar-color: rgb(255 255 255 / 0.25) transparent;
}

.app-tooltip-enter-active {
  transition:
    opacity 180ms ease,
    transform 280ms cubic-bezier(0.22, 1.45, 0.36, 1);
}

.app-tooltip-leave-active {
  transition:
    opacity 120ms ease,
    transform 140ms ease;
}

.app-tooltip-enter-from,
.app-tooltip-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .app-tooltip-enter-active,
  .app-tooltip-leave-active {
    transition: opacity 120ms ease;
  }

  .app-tooltip-enter-from,
  .app-tooltip-leave-to {
    transform: none;
  }
}
</style>
