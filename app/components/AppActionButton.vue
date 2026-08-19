<script setup lang="ts">
import { computed, useAttrs } from 'vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    disabled?: boolean
    loading?: boolean
    type?: 'button' | 'submit'
    block?: boolean
    href?: string
    prependIcon?: string
    appendIcon?: string
    /** `prominent` — taller button with larger label and prepend icon */
    size?: 'default' | 'prominent'
    variant?: 'flat' | 'outlined' | 'tonal' | 'text'
  }>(),
  {
    type: 'button',
    block: true,
    size: 'default',
    variant: 'flat',
  },
)

const attrs = useAttrs()

const vBtnSize = computed(() =>
  props.size === 'prominent' ? 'x-large' : 'large',
)

const styleClass = computed(() => ({
  'auth-cta-btn': props.variant === 'flat',
  'auth-cta-btn--prominent':
    props.variant === 'flat' && props.size === 'prominent',
  'auth-google-btn': props.variant === 'outlined',
  'auth-google-btn--prominent':
    props.variant === 'outlined' && props.size === 'prominent',
}))
</script>

<template>
  <v-btn
    v-bind="attrs"
    :variant="variant"
    :size="vBtnSize"
    rounded="xl"
    :block="block"
    :class="styleClass"
    :type="href ? undefined : type"
    :tag="href ? 'a' : 'button'"
    :href="href"
    :disabled="disabled"
    :loading="loading"
    :prepend-icon="prependIcon"
    :append-icon="appendIcon"
  >
    <slot />
  </v-btn>
</template>
