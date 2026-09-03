<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
  }>(),
  {
    label: 'Thinking',
  },
)
</script>

<template>
  <span class="thinking-state">{{ label }}</span>
</template>

<style scoped>
.thinking-state {
  font-size: 13px;
  line-height: 18px;
  font-weight: 500;
  color: transparent;
  -webkit-text-fill-color: transparent;
  background: linear-gradient(
    90deg,
    var(--muted-foreground) 0%,
    var(--muted-foreground) 30%,
    color-mix(in srgb, var(--muted-foreground) 45%, transparent) 45%,
    color-mix(in srgb, var(--muted-foreground) 45%, transparent) 55%,
    var(--muted-foreground) 70%,
    var(--muted-foreground) 100%
  );
  background-size: 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  animation: thinking-state-shine 2.25s cubic-bezier(0.25, 0.1, 0.25, 1) infinite;
}

@keyframes thinking-state-shine {
  0%,
  18% {
    background-position: 100% 0;
  }

  82%,
  100% {
    background-position: 0% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .thinking-state {
    animation: none;
    color: var(--muted-foreground);
    -webkit-text-fill-color: var(--muted-foreground);
    background: none;
  }
}
</style>
