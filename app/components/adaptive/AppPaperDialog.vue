<script setup lang="ts">
import { useDisplay } from "vuetify";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title?: string;
    maxWidth?: number;
  }>(),
  {
    title: "",
    maxWidth: 480,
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
</script>

<template>
  <v-dialog
    v-model="open"
    :max-width="maxWidth"
    :viewport-margin="viewportMargin"
    scrim="#111111"
    opacity="0.4"
    scrollable
    content-class="app-paper-dialog"
  >
    <div class="app-paper flex flex-col bg-white text-[#111111]">
      <header
        v-if="title || $slots.headerActions"
        class="flex shrink-0 items-center justify-between gap-3 px-5 pt-4 pb-2"
      >
        <div class="flex min-w-0 items-center gap-2">
          <slot name="titleIcon" />
          <h2
            v-if="title"
            class="min-w-0 truncate text-lg font-semibold tracking-tight text-[#111111]"
          >
            {{ title }}
          </h2>
        </div>
        <div class="flex shrink-0 items-center gap-0.5">
          <slot name="headerActions" />
          <v-btn
            icon
            variant="text"
            rounded="lg"
            density="comfortable"
            aria-label="Close dialog"
            @click="open = false"
          >
            <v-icon icon="lucide:x" size="25" />
          </v-btn>
        </div>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <slot />
      </div>

      <footer
        v-if="$slots.footer || $slots.footerStart"
        class="flex shrink-0 items-center gap-2 border-t border-[#ececec] px-5 py-4"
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
