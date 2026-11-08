<script setup lang="ts">
withDefaults(defineProps<{ size?: number; tone?: "working" | "muted" }>(), { size: 12, tone: "working" });
</script>

<template>
  <span
    aria-hidden="true"
    class="player-spin inline-block shrink-0 rounded-full border-2 border-[#333333]"
    :class="tone === 'working' ? 'border-t-[#facc15]' : 'border-t-[#a3a3a3]'"
    :style="{ width: `${size}px`, height: `${size}px` }"
  />
</template>

<style>
.player-spin {
  animation: player-spin 0.9s linear infinite;
}

@keyframes player-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .player-spin {
    animation-duration: 2.4s;
  }
}
</style>
