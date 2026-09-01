<script setup lang="ts">
import { useDisplay } from "vuetify";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title?: string;
    subtitle?: string;
    maxWidth?: number;
    /** Soft floor for dialog body height (desktop). */
    minHeight?: number | string;
    persistent?: boolean;
    closeDisabled?: boolean;
    instant?: boolean;
  }>(),
  {
    title: "",
    subtitle: "",
    maxWidth: 480,
    minHeight: undefined,
    persistent: false,
    closeDisabled: false,
    instant: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();

const display = useDisplay();

const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit("update:modelValue", value),
});

const viewportMargin = computed(() => (display.mdAndUp.value ? 20 : 12));

const paperStyle = computed(() => {
  if (props.minHeight == null) {
    return undefined;
  }

  const value =
    typeof props.minHeight === "number"
      ? `${props.minHeight}px`
      : props.minHeight;

  return { minHeight: value };
});
</script>

<template>
  <v-dialog
    v-model="open"
    :max-width="maxWidth"
    :viewport-margin="viewportMargin"
    :persistent="persistent"
    :transition="instant ? false : undefined"
    scrim="#111111"
    opacity="0.4"
    scrollable
    content-class="app-paper-dialog"
  >
    <div
      class="app-paper flex flex-col bg-white text-[#111111]"
      :style="paperStyle"
    >
      <header
        v-if="title || $slots.headerActions"
        class="flex shrink-0 items-start justify-between gap-3 px-5 pt-4 pb-2"
      >
        <div class="flex min-w-0 flex-col gap-0.5">
          <div class="flex min-w-0 items-center gap-2">
            <slot name="titleIcon" />
            <h2
              v-if="title"
              class="min-w-0 truncate text-lg font-semibold tracking-tight text-[#111111]"
            >
              {{ title }}
            </h2>
          </div>
          <p
            v-if="subtitle"
            class="text-muted-foreground text-body-sm leading-snug"
          >
            {{ subtitle }}
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-0.5">
          <slot name="headerActions" />
          <v-btn
            icon
            variant="text"
            rounded="lg"
            density="compact"
            aria-label="Close dialog"
            :disabled="closeDisabled"
            @click="open = false"
          >
            <v-icon color="muted-foreground" icon="lucide:x" size="16" />
          </v-btn>
        </div>
      </header>
      <v-divider class="mt-2 mb-4" />

      <div class="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <slot />
      </div>

      <footer
        v-if="$slots.footer || $slots.footerStart"
        class="flex shrink-0 items-center gap-2 border-t border-[#ececec] px-5 py-2"
        :class="$slots.footerStart ? 'justify-between' : 'justify-end'"
      >
        <div v-if="$slots.footerStart" class="flex min-w-0 items-center">
          <slot name="footerStart" />
        </div>
        <div class="flex shrink-0 items-center justify-end gap-2">
          <slot name="footer" />
        </div>
      </footer>
    </div>
  </v-dialog>
</template>
