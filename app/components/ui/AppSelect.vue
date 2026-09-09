<script setup lang="ts" generic="TValue">
import IconifyIcon from "~/components/IconifyIcon.vue";
import AppFloatingSurface from "~/components/ui/AppFloatingSurface.vue";
import AppSelectItem from "~/components/ui/AppSelectItem.vue";
import { Input } from "~/components/ui/input";

export type AppSelectTone =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "pink"
  | "purple";

export type AppSelectOption<Value = unknown> = {
  value: Value;
  label: string;
  icon?: string;
  tone?: AppSelectTone;
  disabled?: boolean;
};

const model = defineModel<TValue>({ required: true });

const props = withDefaults(
  defineProps<{
    options: AppSelectOption<TValue>[];
    placeholder?: string;
    ariaLabel?: string;
    searchable?: boolean;
    searchPlaceholder?: string;
    location?: "bottom start" | "bottom end" | "top start" | "top end";
    minWidth?: number | string;
    disabled?: boolean;
    loading?: boolean;
    closeOnSelect?: boolean;
    checkmark?: boolean;
  }>(),
  {
    placeholder: "Select",
    ariaLabel: "Select option",
    searchable: false,
    searchPlaceholder: "Search",
    location: "bottom start",
    minWidth: 180,
    disabled: false,
    loading: false,
    closeOnSelect: true,
  },
);

const menuOpen = ref(false);
const search = ref("");
const pendingSelection = ref<TValue | null | undefined>(undefined);
const hasPendingSelection = computed(() => pendingSelection.value !== undefined);

const selectedOption = computed(
  () => props.options.find((option) => Object.is(option.value, model.value)) ?? null,
);

const hasIcons = computed(() => props.options.some((option) => Boolean(option.icon)));

const showCheckmark = computed(() => props.checkmark ?? hasIcons.value);

const menuContentClass = computed(() =>
  hasIcons.value || showCheckmark.value
    ? "app-floating-menu app-floating-menu--rich"
    : "app-floating-menu",
);

const displayLabel = computed(() => {
  const value = hasPendingSelection.value ? pendingSelection.value : model.value;

  if (value === null || value === undefined) {
    return props.placeholder;
  }

  const option = props.options.find((candidate) => Object.is(candidate.value, value));

  return option?.label ?? props.placeholder;
});

const filteredOptions = computed(() => {
  if (!props.searchable) {
    return props.options;
  }

  const query = search.value.trim().toLowerCase();

  if (query === "") {
    return props.options;
  }

  return props.options.filter((option) =>
    option.label.toLowerCase().includes(query),
  );
});

const menuStyle = computed(() => ({
  minWidth: typeof props.minWidth === "number" ? `${props.minWidth}px` : props.minWidth,
}));

watch(menuOpen, (open) => {
  if (!open) {
    search.value = "";
  } else {
    pendingSelection.value = undefined;
  }
});

function commitPendingSelection(): void {
  if (!hasPendingSelection.value) {
    return;
  }

  model.value = pendingSelection.value as TValue;
  pendingSelection.value = undefined;
}

function handleMenuHidden(): void {
  commitPendingSelection();
}

function optionKey(option: AppSelectOption<TValue>): string {
  if (option.value === null) {
    return "__null__";
  }

  if (option.value === undefined) {
    return "__undefined__";
  }

  return String(option.value);
}

function selectOption(value: TValue): void {
  const option = props.options.find((candidate) => Object.is(candidate.value, value));

  if (option?.disabled) {
    return;
  }

  if (props.closeOnSelect) {
    pendingSelection.value = value;
    menuOpen.value = false;
    return;
  }

  model.value = value;
}
</script>

<template>
  <AppFloatingSurface
    v-model="menuOpen"
    :location="location"
    :disabled="disabled || loading"
    trigger="click"
    @hidden="handleMenuHidden"
  >
    <template #trigger="{ props: activatorProps }">
      <button
        type="button"
        v-bind="activatorProps"
        class="app-select-trigger inline-flex h-9 shrink-0 items-center bg-muted px-3 text-sm font-normal text-foreground"
        :class="{ 'app-select-trigger--open': menuOpen }"
        :disabled="disabled || loading"
        :aria-label="ariaLabel"
        aria-haspopup="listbox"
      >
        <span class="min-w-0 flex-1 truncate text-left leading-5">{{ displayLabel }}</span>
        <span class="ms-2 inline-flex shrink-0 items-center">
          <IconifyIcon
            v-if="loading"
            name="lucide:loader-circle"
            class="size-3.5 animate-spin text-primary"
          />
          <IconifyIcon
            v-else
            name="lucide:chevron-down"
            class="size-4 text-foreground"
          />
        </span>
      </button>
    </template>

    <template #content>
      <div :class="menuContentClass" :style="menuStyle">
        <div v-if="searchable" class="px-2 pt-2" @click.stop>
          <div class="relative">
            <IconifyIcon
              name="lucide:search"
              class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              v-model="search"
              :placeholder="searchPlaceholder"
              class="h-8 border-transparent bg-muted pl-8 shadow-none focus-visible:border-border focus-visible:bg-popover"
              aria-label="Search options"
            />
          </div>
        </div>

        <div role="listbox" :aria-label="ariaLabel" class="flex flex-col">
          <p v-if="options.length === 0" class="text-muted-foreground px-3 py-2 text-sm">
            No options.
          </p>
          <p
            v-else-if="filteredOptions.length === 0"
            class="text-muted-foreground px-3 py-2 text-sm"
          >
            No matching options.
          </p>

          <AppSelectItem
            v-for="option in filteredOptions"
            :key="optionKey(option)"
            :option="option"
            :active="Object.is(hasPendingSelection ? pendingSelection : model, option.value)"
            :checkmark="showCheckmark"
            @select="selectOption"
          />

          <slot name="footer" />
        </div>
      </div>
    </template>
  </AppFloatingSurface>
</template>

<style scoped>
.app-select-trigger {
  height: 36px;
  min-height: 36px;
  padding-inline: 12px;
  border: 0;
  border-radius: var(--radius-lg, 8px);
  cursor: pointer;
  transition: background-color 150ms ease;
}

.app-select-trigger:hover:not(:disabled),
.app-select-trigger--open {
  background: color-mix(in srgb, var(--foreground) 8%, var(--muted));
}

.app-select-trigger:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
