<script setup lang="ts">
export type AppSelectorItem = {
  title: string;
  value: string;
  disabled?: boolean;
};

const props = withDefaults(
  defineProps<{
    modelValue: string | null;
    items: AppSelectorItem[];
    placeholder?: string;
    disabled?: boolean;
    loading?: boolean;
    ariaLabel?: string;
    searchable?: boolean;
    variant?:
      | "outlined"
      | "filled"
      | "plain"
      | "outlined-tonal"
      | "flat"
      | "text"
      | "elevated"
      | "tonal";
  }>(),
  {
    placeholder: "Select",
    disabled: false,
    loading: false,
    ariaLabel: "Select option",
    searchable: false,
    variant: "outlined",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
}>();

const menuOpen = ref(false);
const search = ref("");

const selectedItem = computed(
  () => props.items.find((item) => item.value === props.modelValue) ?? null,
);

const displayLabel = computed(
  () => selectedItem.value?.title ?? props.placeholder,
);

const buttonVariant = computed(() => {
  switch (props.variant) {
    case "filled":
      return "flat";
    case "outlined-tonal":
      return "tonal";
    default:
      return props.variant;
  }
});

const filteredItems = computed(() => {
  if (!props.searchable) {
    return props.items;
  }

  const query = search.value.trim().toLowerCase();

  if (!query) {
    return props.items;
  }

  return props.items.filter((item) => item.title.toLowerCase().includes(query));
});

watch(menuOpen, (open) => {
  if (!open) {
    search.value = "";
  }
});

function selectItem(item: AppSelectorItem): void {
  if (item.disabled) {
    return;
  }

  emit("update:modelValue", item.value);
  menuOpen.value = false;
}
</script>

<template>
  <v-menu
    v-model="menuOpen"
    :close-on-content-click="false"
    location="bottom start"
    origin="auto"
    offset="4"
    min-width="auto"
    :z-index="3100"
    scroll-strategy="reposition"
    location-strategy="connected"
    content-class="app-selector-menu"
  >
    <template #activator="{ props: activatorProps }">
      <v-btn
        v-bind="activatorProps"
        :variant="buttonVariant"
        rounded="lg"
        density="compact"
        block
        class="group app-selector-activator shrink-0 bg-muted text-none"
        :class="{ 'app-selector-activator--open': menuOpen }"
        :disabled="disabled || loading"
        :aria-label="ariaLabel"
        :aria-expanded="menuOpen"
        aria-haspopup="listbox"
      >
        <div class="flex min-w-0 w-full items-center gap-2 px-0.5">
          <slot name="prepend" />
          <span
            class="min-w-0 flex-1 truncate text-left text-body-sm font-medium"
            :class="selectedItem ? 'text-[#111111]' : 'text-muted-foreground'"
          >
            {{ displayLabel }}
          </span>
          <v-progress-circular
            v-if="loading"
            indeterminate
            size="14"
            width="2"
            color="primary"
            class="shrink-0"
          />
          <v-icon
            v-else
            icon="fluent:chevron-up-down-16-filled"
            size="14"
            class="text-muted-foreground shrink-0 group-hover:text-foreground"
          />
        </div>
      </v-btn>
    </template>

    <v-card flat rounded="lg" min-width="220" class="overflow-hidden">
      <div v-if="searchable" class="mb-1 px-3 pt-2" @click.stop>
        <v-text-field
          v-model="search"
          variant="plain"
          flat
          density="compact"
          hide-details
          clearable
          single-line
          placeholder="Search"
          aria-label="Search options"
        >
          <template #prepend-inner>
            <v-icon
              icon="lucide:search"
              size="14"
              class="text-muted-foreground shrink-0"
            />
          </template>
        </v-text-field>
      </div>

      <v-divider v-if="searchable" />

      <v-list
        class="max-h-60 overflow-y-auto bg-transparent p-0!"
        density="compact"
        color="primary"
        nav
        :lines="false"
        role="listbox"
        :aria-label="ariaLabel"
      >
        <div class="my-1 px-1">
          <p
            v-if="items.length === 0"
            class="text-muted-foreground px-3 py-2 text-xs"
          >
            No options.
          </p>
          <p
            v-else-if="filteredItems.length === 0"
            class="text-muted-foreground px-3 py-2 text-xs"
          >
            No matching options.
          </p>

          <v-list-item
            v-for="item in filteredItems"
            :key="item.value"
            rounded="lg"
            :active="modelValue === item.value"
            :disabled="item.disabled"
            density="compact"
            :lines="false"
            @click="selectItem(item)"
          >
            <slot name="item" :item="item" :active="modelValue === item.value">
              <v-list-item-title class="flex min-w-0 items-center gap-2">
                <span class="truncate">{{ item.title }}</span>
              </v-list-item-title>
            </slot>

            <template v-if="modelValue === item.value" #append>
              <v-icon icon="lucide:check" size="13" class="text-primary" />
            </template>
          </v-list-item>
        </div>
      </v-list>

      <template v-if="$slots.footer">
        <v-divider />
        <v-list
          class="bg-transparent p-0!"
          density="compact"
          nav
          :lines="false"
        >
          <div class="my-1 px-1" @click="menuOpen = false">
            <slot name="footer" />
          </div>
        </v-list>
      </template>
    </v-card>
  </v-menu>
</template>
