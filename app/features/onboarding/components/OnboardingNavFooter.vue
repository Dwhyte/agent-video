<script setup lang="ts">
import OnboardingFooterCta from "~/features/onboarding/components/OnboardingFooterCta.vue";

withDefaults(
  defineProps<{
    showBack?: boolean;
    primaryLabel?: string;
    disabled?: boolean;
    loading?: boolean;
  }>(),
  {
    showBack: true,
    primaryLabel: "Continue",
    disabled: false,
    loading: false,
  },
);

const emit = defineEmits<{
  back: [];
  primary: [];
}>();
</script>

<template>
  <div class="flex items-center justify-between gap-4">
    <v-btn
      v-if="showBack"
      variant="tonal"
      rounded="lg"
      size="large"
      class="shrink-0 bg-foreground/5 text-foreground"
      @click="emit('back')"
    >
      Back
    </v-btn>
    <div v-else class="shrink-0" />

    <OnboardingFooterCta
      :block="false"
      :disabled="disabled"
      :loading="loading"
      class="min-w-[8rem]"
      @click="emit('primary')"
    >
      {{ primaryLabel }}
    </OnboardingFooterCta>
  </div>
</template>
