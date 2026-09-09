<script setup lang="ts">
import IconifyIcon from "~/components/IconifyIcon.vue";
import { Button } from "~/components/ui/button";
import { cn } from "@/lib/utils";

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
    ripple?: boolean;
  }>(),
  {
    variant: "flat",
    density: "default",
    rounded: "lg",
    type: "button",
    iconClass: "size-4",
    muted: false,
    block: false,
    ripple: true,
  },
);

const iconName = computed(() => (typeof props.icon === "string" ? props.icon : null));
const isIconButton = computed(() => Boolean(props.icon));

const shadcnVariant = computed(() => {
  if (props.color === "primary" && props.variant === "flat") {
    return "default" as const;
  }

  switch (props.variant) {
    case "outlined":
      return "outline" as const;
    case "text":
    case "plain":
      return "ghost" as const;
    case "tonal":
      return "secondary" as const;
    case "elevated":
      return "default" as const;
    case "flat":
    default:
      return "ghost" as const;
  }
});

const shadcnSize = computed(() => {
  if (isIconButton.value) {
    if (props.size === "x-small" || props.density === "compact") {
      return "icon-xs" as const;
    }

    if (props.density === "comfortable") {
      return "icon-sm" as const;
    }

    return "icon" as const;
  }

  if (props.size === "x-small" || props.density === "compact") {
    return "xs" as const;
  }

  if (props.density === "comfortable") {
    return "sm" as const;
  }

  if (props.size === "large" || props.size === "lg") {
    return "lg" as const;
  }

  return "default" as const;
});

const buttonClass = computed(() =>
  cn(
    "app-button rounded-lg",
    props.block && "w-full",
    props.variant === "flat" && !props.color && "bg-muted text-foreground hover:bg-muted/80",
    props.muted && "app-button--muted",
    typeof props.rounded === "string" && props.rounded === "xl" && "rounded-xl",
  ),
);
</script>

<template>
  <Button
    :type="type"
    :variant="shadcnVariant"
    :size="shadcnSize"
    :disabled="disabled || loading"
    :aria-label="ariaLabel"
    :class="buttonClass"
  >
    <IconifyIcon
      v-if="loading"
      name="lucide:loader-circle"
      :class="cn(iconClass, 'animate-spin')"
    />
    <IconifyIcon v-else-if="prependIcon" :name="prependIcon" :class="iconClass" />
    <IconifyIcon v-if="iconName && !loading" :name="iconName" :class="iconClass" />
    <slot v-if="!isIconButton" />
    <IconifyIcon v-if="appendIcon && !loading" :name="appendIcon" :class="iconClass" />
  </Button>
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

.app-button--muted :deep(svg) {
  color: inherit;
}
</style>
