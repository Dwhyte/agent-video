<script setup lang="ts">
import DotMatrixLoader from "~/components/player/DotMatrixLoader.vue";

/** Stand-in for the agent's message while the server is still answering. */
defineProps<{ label: string }>();
</script>

<template>
  <div class="flex items-center gap-2" role="status" aria-live="polite">
    <span class="flex size-5 shrink-0 items-center justify-center text-[#fafafa]">
      <DotMatrixLoader :size="16" />
    </span>
    <span class="thinking-shimmer text-[13px] font-medium">{{ label }}</span>
  </div>
</template>

<style scoped>
/* Same idea as the "Thinking…" line in modern chat apps: a soft light sweeping through the words. */
.thinking-shimmer {
  background: linear-gradient(90deg, #6b6b6b 0%, #6b6b6b 35%, #f5f5f5 50%, #6b6b6b 65%, #6b6b6b 100%);
  background-size: 250% 100%;
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
  animation: thinking-sweep 1.8s linear infinite;
}

@keyframes thinking-sweep {
  from {
    background-position: 100% 0;
  }
  to {
    background-position: -150% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .thinking-shimmer {
    animation: none;
    color: #a3a3a3;
    background: none;
  }
}
</style>
