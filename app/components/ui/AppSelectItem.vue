<script setup lang="ts" generic="TValue">
import IconifyIcon from "~/components/IconifyIcon.vue";
import type { AppSelectOption, AppSelectTone } from "~/components/ui/AppSelect.vue";

const toneClass: Record<AppSelectTone, string> = {
  neutral: "border-border bg-muted text-foreground",
  primary: "border-primary-edge bg-primary-soft text-primary",
  success: "border-success-edge bg-success-soft text-success",
  warning: "border-warning-edge bg-warning-soft text-warning",
  pink: "border-category-content/25 bg-category-content-soft text-category-content",
  purple: "border-category-social/25 bg-category-social-soft text-category-social",
};

const props = withDefaults(
  defineProps<{
    option: AppSelectOption<TValue>;
    active: boolean;
    checkmark?: boolean;
  }>(),
  {
    checkmark: false,
  },
);

const emit = defineEmits<{
  select: [value: TValue];
}>();

const iconTone = computed(() => props.option.tone ?? "neutral");

function handleSelect(): void {
  if (props.option.disabled) {
    return;
  }

  emit("select", props.option.value);
}
</script>

<template>
  <button
    type="button"
    role="option"
    :aria-selected="active"
    :data-active="active ? 'true' : 'false'"
    :disabled="option.disabled"
    class="app-floating-menu-item"
    @click="handleSelect"
  >
    <span
      v-if="option.icon"
      class="flex size-5 shrink-0 items-center justify-center rounded-md border"
      :class="toneClass[iconTone]"
    >
      <IconifyIcon :name="option.icon" class="size-3" />
    </span>

    <span class="min-w-0 flex-1 truncate">{{ option.label }}</span>

    <IconifyIcon
      v-if="checkmark"
      name="lucide:check"
      class="size-3.5 shrink-0 text-primary"
      :class="active ? 'opacity-100' : 'opacity-0'"
    />
  </button>
</template>
