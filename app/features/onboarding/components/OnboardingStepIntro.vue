<script setup lang="ts">
defineProps<{
  greeting?: string
  title: string
  subtitle?: string
}>()
</script>

<template>
  <div>
    <p
      v-if="greeting"
      class="font-display text-2xl font-extrabold text-[var(--auth-ink)]"
    >
      Hey {{ greeting }}!
    </p>
    <div class="flex items-center gap-1" :class="{ 'mt-1': greeting }">
      <h1 class="font-display text-2xl font-extrabold text-[var(--auth-ink)]">
        {{ title }}
      </h1>
      <slot name="title-action" />
    </div>
    <p v-if="subtitle" class="mt-2 text-sm text-[var(--auth-muted)]">
      {{ subtitle }}
    </p>
  </div>
</template>
