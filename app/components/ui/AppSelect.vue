<script setup lang="ts" generic="TValue">
import AppSelectItem from "~/components/ui/AppSelectItem.vue";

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

const selectedOption = computed(
  () => props.options.find((option) => Object.is(option.value, model.value)) ?? null,
);

const hasIcons = computed(() => props.options.some((option) => Boolean(option.icon)));

const showCheckmark = computed(() => props.checkmark ?? hasIcons.value);

const menuContentClass = computed(() =>
  hasIcons.value || showCheckmark.value
    ? "app-select-menu app-select-menu--rich"
    : "app-select-menu",
);

const displayLabel = computed(() => {
  if (model.value === null || model.value === undefined) {
    return props.placeholder;
  }

  return selectedOption.value?.label ?? props.placeholder;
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

watch(menuOpen, (open) => {
  if (!open) {
    search.value = "";
  }
});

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

  model.value = value;

  if (props.closeOnSelect) {
    menuOpen.value = false;
  }
}
</script>

<template>
  <v-menu
    v-model="menuOpen"
    :close-on-content-click="false"
    :location="location"
    offset="6"
    attach="#app"
    :content-class="menuContentClass"
  >
    <template #activator="{ props: activatorProps }">
      <v-btn
        v-bind="activatorProps"
        class="app-select-trigger h-9 shrink-0 bg-muted px-3 text-none"
        :class="{ 'app-select-trigger--open': menuOpen }"
        :disabled="disabled || loading"
        :aria-label="ariaLabel"
        :aria-expanded="menuOpen"
        aria-haspopup="listbox"
      >
        <span class="min-w-0 truncate text-sm leading-5 font-normal text-foreground">{{
          displayLabel
        }}</span>
        <template #append>
          <v-progress-circular
            v-if="loading"
            indeterminate
            size="14"
            width="2"
            color="primary"
          />
          <v-icon v-else icon="lucide:chevron-down" size="16" class="text-foreground" />
        </template>
      </v-btn>
    </template>

    <v-card flat rounded="xl" :min-width="minWidth" class="bg-popover overflow-hidden">
      <div v-if="searchable" class="px-2 pt-2" @click.stop>
        <v-text-field
          v-model="search"
          :placeholder="searchPlaceholder"
          variant="underlined"
          flat
          density="compact"
          hide-details
          single-line
          persistent-placeholder
          rounded="lg"
          center-affix
          aria-label="Search options"
        >
          <template #prepend-inner>
            <v-icon icon="lucide:search" size="16" />
          </template>
        </v-text-field>
      </div>

      <v-list
        class="bg-transparent"
        density="compact"
        nav
        :lines="false"
        role="listbox"
        :aria-label="ariaLabel"
      >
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
          :active="Object.is(model, option.value)"
          :checkmark="showCheckmark"
          @select="selectOption"
        />

        <slot name="footer" />
      </v-list>
    </v-card>
  </v-menu>
</template>

<style scoped>
.app-select-trigger {
  height: 36px;
  min-height: 36px;
  padding-inline: 12px;
}

.app-select-trigger :deep(.v-btn__overlay) {
  opacity: 0;
}

.app-select-trigger :deep(.v-btn__content) {
  width: 100%;
}

.app-select-trigger :deep(.v-btn__append) {
  margin-inline-start: 8px;
}

.app-select-trigger:hover:not(:disabled),
.app-select-trigger--open {
  background: color-mix(in srgb, var(--foreground) 8%, var(--muted));
}
</style>

<style>
.app-select-menu {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--popover);
  box-shadow: var(--shadow-overlay);
}

.app-select-menu .v-list {
  padding: 6px;
}

.app-select-menu .v-list-item {
  min-height: 36px;
  padding-inline: 12px;
  padding-block: 8px;
  border-radius: 8px;
}

.app-select-menu .v-list-item__overlay {
  opacity: 0;
}

.app-select-menu .v-list-item-title {
  font-size: 14px;
  font-weight: 400;
  letter-spacing: 0;
  line-height: 20px;
  color: var(--foreground);
}

.app-select-menu .v-list-item--active,
.app-select-menu .v-list-item:hover:not(.v-list-item--disabled) {
  background: var(--muted);
}

.app-select-menu .v-list-item--active:hover:not(.v-list-item--disabled) {
  background: color-mix(in srgb, var(--foreground) 8%, var(--muted));
}

.app-select-menu--rich .v-list-item {
  min-height: 36px;
  padding-inline: 10px;
  padding-block: 4px;
}
</style>
