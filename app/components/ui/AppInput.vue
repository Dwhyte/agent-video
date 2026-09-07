<script setup lang="ts">
import AppTooltip from "~/components/ui/AppTooltip.vue";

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
</script>

<template>
  <div class="flex w-full flex-col gap-1.5">
    <div v-if="label || $slots.label" class="flex items-center gap-1.5">
      <slot name="label">
        <label :for="fieldId" class="text-sm font-medium text-foreground">{{
          label
        }}</label>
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

    <v-textarea
      v-if="multiline"
      :id="fieldId"
      v-model="model"
      class="app-input-field"
      :placeholder="placeholder"
      :disabled="disabled"
      :rows="rows"
      :max-rows="maxRows"
      :auto-grow="autoGrow"
      no-resize
      :error-messages="errorMessages"
      :hide-details="hideDetails"
      :aria-label="inputAriaLabel"
      persistent-placeholder
    >
      <template v-if="$slots.append" #append-inner>
        <slot name="append" />
      </template>
    </v-textarea>

    <v-text-field
      v-else
      :id="fieldId"
      v-model="model"
      class="app-input-field"
      :type="type"
      :placeholder="placeholder"
      :disabled="disabled"
      :maxlength="maxlength"
      :error-messages="errorMessages"
      :hide-details="hideDetails"
      :aria-label="inputAriaLabel"
      single-line
      persistent-placeholder
    >
      <template v-if="$slots.append" #append-inner>
        <slot name="append" />
      </template>
    </v-text-field>
  </div>
</template>

<style scoped>
.app-input-field {
  --v-input-control-height: 32px;
  --v-input-padding-top: 0px;
  --v-field-padding-top: 0px;
  --v-field-padding-bottom: 0px;
  --v-field-input-padding-top: 0px;
  --v-field-input-padding-bottom: 0px;
}

.app-input-field :deep(.v-field) {
  min-height: 32px;
  border: 1px solid transparent;
  background-color: var(--muted);
  box-shadow: none;
}

.app-input-field :deep(.v-field__outline),
.app-input-field :deep(.v-field__overlay) {
  display: none;
}

.app-input-field:hover :deep(.v-field) {
  background-color: color-mix(in srgb, var(--foreground) 8%, var(--muted));
}

.app-input-field :deep(.v-field--focused) {
  border-color: var(--border);
  background-color: var(--popover);
}

.app-input-field:hover :deep(.v-field--focused) {
  background-color: var(--popover);
}

.app-input-field :deep(input.v-field__input),
.app-input-field :deep(textarea.v-field__input) {
  min-height: 32px;
  padding-block: 6px;
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--foreground);
}

.app-input-field :deep(.v-field__input::placeholder) {
  color: var(--muted-foreground);
  opacity: 1;
}
</style>
