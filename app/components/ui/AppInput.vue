<script setup lang="ts">
import AppTooltip from "~/components/ui/AppTooltip.vue";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { cn } from "@/lib/utils";

const model = defineModel<string>({ default: "" });

const props = withDefaults(
  defineProps<{
    label?: string;
    tooltip?: string;
    placeholder?: string;
    ariaLabel?: string;
    disabled?: boolean;
    multiline?: boolean;
    rows?: number;
    maxRows?: number;
    autoGrow?: boolean;
    type?: string;
    maxlength?: number | string;
    errorMessages?: string | string[];
    hideDetails?: boolean | "auto";
  }>(),
  {
    rows: 3,
    autoGrow: true,
    type: "text",
    hideDetails: "auto",
  },
);

const fieldId = useId();

const inputAriaLabel = computed(
  () => props.ariaLabel ?? props.label ?? props.placeholder,
);

const fieldClass = cn(
  "app-input-field min-h-8 border border-transparent bg-muted shadow-none",
  "hover:bg-[color-mix(in_srgb,var(--foreground)_8%,var(--muted))]",
  "focus-visible:border-border focus-visible:bg-popover focus-visible:ring-0",
);

const normalizedErrors = computed(() => {
  if (!props.errorMessages) {
    return [] as string[];
  }

  return Array.isArray(props.errorMessages)
    ? props.errorMessages
    : [props.errorMessages];
});

const showErrors = computed(
  () =>
    props.hideDetails !== true &&
    normalizedErrors.value.length > 0,
);
</script>

<template>
  <div class="flex w-full flex-col gap-1.5">
    <div v-if="label || $slots.label" class="flex items-center gap-1.5">
      <slot name="label">
        <Label :for="fieldId" class="text-sm font-medium text-foreground">{{
          label
        }}</Label>
      </slot>

      <AppTooltip
        v-if="tooltip || $slots.tooltip"
        location="top"
        open-on-click
        :aria-label="`${label ?? 'Field'} help`"
      >
        <slot name="tooltip">{{ tooltip }}</slot>
      </AppTooltip>
    </div>

    <div class="relative">
      <Textarea
        v-if="multiline"
        :id="fieldId"
        v-model="model"
        :placeholder="placeholder"
        :disabled="disabled"
        :rows="rows"
        :aria-label="inputAriaLabel"
        :class="cn(fieldClass, 'min-h-[calc(var(--rows,3)*1.5rem+12px)] py-1.5')"
        :style="{ '--rows': rows }"
      />
      <Input
        v-else
        :id="fieldId"
        v-model="model"
        :type="type"
        :placeholder="placeholder"
        :disabled="disabled"
        :maxlength="maxlength"
        :aria-label="inputAriaLabel"
        :class="fieldClass"
      />

      <div
        v-if="$slots.append"
        class="pointer-events-none absolute inset-y-0 right-2 flex items-center [&>*]:pointer-events-auto"
      >
        <slot name="append" />
      </div>
    </div>

    <p
      v-for="(message, index) in normalizedErrors"
      v-show="showErrors"
      :key="index"
      class="text-destructive text-xs"
    >
      {{ message }}
    </p>
  </div>
</template>

<style scoped>
.app-input-field :deep(input),
.app-input-field :deep(textarea) {
  min-height: 32px;
  padding-block: 6px;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--foreground);
}

.app-input-field :deep(input::placeholder),
.app-input-field :deep(textarea::placeholder) {
  color: var(--muted-foreground);
  opacity: 1;
}
</style>
