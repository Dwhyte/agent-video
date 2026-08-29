<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    progress?: number;
    finishing?: boolean;
  }>(),
  {
    progress: 0,
    finishing: false,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  cancel: [];
}>();

const heading = computed(() =>
  props.finishing ? "Finishing upload" : "Loading media",
);

const ringValue = computed(() =>
  props.finishing ? 100 : Math.max(0, Math.min(100, props.progress)),
);
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    persistent
    :close-on-back="false"
    max-width="280"
    scrim="#0a0a0b"
    opacity="0.55"
    no-click-animation
    content-class="reel-loading-media-dialog"
    aria-labelledby="reel-loading-media-title"
  >
    <div
      class="flex flex-col items-center rounded-[22px] bg-[#2c2c30] px-8 pt-8 pb-5 text-center text-white"
    >
      <v-progress-circular
        :model-value="ringValue"
        :indeterminate="!finishing && ringValue < 1"
        color="white"
        size="44"
        width="3"
      />
      <p
        id="reel-loading-media-title"
        class="mt-4 text-[17px] font-semibold tracking-tight"
      >
        {{ heading }}
      </p>
      <p
        v-if="!finishing && ringValue > 0"
        class="mt-1 text-sm text-white/55"
      >
        {{ ringValue }}%
      </p>
      <v-btn
        variant="text"
        rounded="lg"
        class="mt-5 text-white"
        :disabled="finishing"
        @click="emit('cancel')"
      >
        Cancel
      </v-btn>
    </div>
  </v-dialog>
</template>
