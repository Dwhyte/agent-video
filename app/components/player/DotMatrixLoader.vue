<script setup lang="ts">
/**
 * 5×5 dot grid that fills each column bottom-up, then releases. Used where the agent avatar
 * sits while we're waiting on a response. Adapted from dot-matrix-animations "Compile" (icon-28).
 */
withDefaults(defineProps<{ size?: number }>(), { size: 18 });

const STEP = 11;
const dots = Array.from({ length: 25 }, (_, index) => {
  const row = Math.floor(index / 5);
  const col = index % 5;

  return { key: index, x: 6 + col * STEP, y: 6 + row * STEP, delay: (4 - row) * 240 + col * 96 };
});
</script>

<template>
  <svg
    viewBox="0 0 56 56"
    :width="size"
    :height="size"
    class="dot-matrix shrink-0"
    role="img"
    aria-label="Working"
  >
    <circle v-for="dot in dots" :key="`b${dot.key}`" :cx="dot.x" :cy="dot.y" r="2.4" fill="currentColor" opacity="0.07" />
    <circle
      v-for="dot in dots"
      :key="`l${dot.key}`"
      class="dot-matrix-lit"
      :cx="dot.x"
      :cy="dot.y"
      r="3.1"
      fill="currentColor"
      :style="{ animationDelay: `${dot.delay}ms` }"
    />
  </svg>
</template>

<style scoped>
.dot-matrix-lit {
  opacity: 0;
  animation: dot-matrix-fill 2400ms cubic-bezier(0.65, 0, 0.35, 1) infinite both;
}

@keyframes dot-matrix-fill {
  0% {
    opacity: 0.08;
  }
  14% {
    opacity: 1;
  }
  72% {
    opacity: 0.95;
  }
  100% {
    opacity: 0.08;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dot-matrix-lit {
    animation: none;
    opacity: 0.45;
  }
}
</style>
