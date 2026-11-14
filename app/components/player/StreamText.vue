<script setup lang="ts">
import { STREAM_STEP_MS } from "~/lib/streamText";

/**
 * Text that arrives like a streamed AI reply: word by word, each word easing in.
 * With `stream` off it's plain text (history, refreshes).
 */
const props = withDefaults(defineProps<{ text: string; stream?: boolean; delay?: number }>(), { stream: false, delay: 0 });

// Words and the spaces between them, so wrapping stays exactly as plain text.
const tokens = computed(() => props.text.split(/(\s+)/).filter(Boolean));
</script>

<template>
  <template v-if="!stream">{{ text }}</template>
  <template v-else>
    <span
      v-for="(token, index) in tokens"
      :key="index"
      class="stream-word"
      :style="{ animationDelay: `${delay + index * STREAM_STEP_MS}ms` }"
    >{{ token }}</span>
  </template>
</template>

<style>
.stream-word {
  animation: stream-word 0.32s ease-out both;
}

/* The agent's name line, under the loading line that's fading out. */
.stream-head {
  animation: stream-word 0.2s ease-out both;
}

/* Buttons and rows under the text: in once the words are done. */
.stream-after {
  animation: stream-after 0.3s ease-out both;
}

@keyframes stream-word {
  from {
    opacity: 0;
  }
}

@keyframes stream-after {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stream-word,
  .stream-head,
  .stream-after {
    animation: none;
  }
}
</style>
