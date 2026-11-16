<script setup lang="ts">
// Looping edge trace for anything still being uploaded or processed.
// Sits absolutely over its parent and inherits the parent's corner radius.
defineProps<{
  dim?: boolean;
  thickness?: number;
}>();
</script>

<template>
  <span
    class="preview-ring"
    :class="dim ? 'opacity-50' : undefined"
    :style="{ padding: `${thickness ?? 1.5}px` }"
    aria-hidden="true"
  >
    <span class="preview-ring-spin" />
  </span>
</template>

<style scoped>
.preview-ring {
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  transition: opacity 0.3s;
}

.preview-ring-spin {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 250%;
  aspect-ratio: 1;
  translate: -50% -50%;
  background: conic-gradient(from 0deg, transparent 0deg, transparent 250deg, var(--av-link) 340deg, #c7cdff 360deg);
  animation: preview-spin 1.8s linear infinite;
}

@keyframes preview-spin {
  to {
    rotate: 360deg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .preview-ring-spin {
    animation-duration: 6s;
  }
}
</style>
