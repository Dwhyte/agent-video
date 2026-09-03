<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { renderChatMarkdown } from '~/lib/chat/renderMarkdown'

const CHAR_MS = 14
const CHARS_PER_TICK = 2

const props = withDefaults(
  defineProps<{
    text: string
    animate?: boolean
    pending?: boolean
  }>(),
  {
    animate: true,
    pending: false,
  },
)

const emit = defineEmits<{
  reveal: []
  complete: []
}>()

const shown = ref('')
let intervalId: ReturnType<typeof setInterval> | null = null

const html = computed(() => renderChatMarkdown(shown.value))
const isStreaming = computed(
  () =>
    (props.animate && shown.value.length < props.text.length)
    || (!props.animate && props.pending),
)

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

function stopTypewriter(): void {
  if (intervalId === null) {
    return
  }

  clearInterval(intervalId)
  intervalId = null
}

function showLiveText(): void {
  stopTypewriter()
  shown.value = props.text
  emit('reveal')

  if (!props.pending) {
    emit('complete')
  }
}

function startTypewriter(): void {
  stopTypewriter()
  shown.value = ''

  if (props.text === '' || !props.animate || prefersReducedMotion()) {
    shown.value = props.text
    emit('complete')

    return
  }

  let cursor = 0

  intervalId = setInterval(() => {
    cursor += CHARS_PER_TICK
    shown.value = props.text.slice(0, cursor)
    emit('reveal')

    if (cursor >= props.text.length) {
      stopTypewriter()
      emit('complete')
    }
  }, CHAR_MS)
}

watch(
  () => [props.text, props.animate, props.pending] as const,
  () => {
    if (!props.animate) {
      showLiveText()
      return
    }

    startTypewriter()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopTypewriter()
})
</script>

<template>
  <div class="chat-markdown">
    <div v-html="html" />
    <span v-if="isStreaming" class="streaming-text-caret" />
  </div>
</template>

<style scoped>
.chat-markdown {
  max-width: 100%;
  font-size: 14px;
  line-height: 1.55;
  color: var(--foreground);
  overflow-wrap: anywhere;
}

.chat-markdown :deep(h1),
.chat-markdown :deep(h2),
.chat-markdown :deep(h3) {
  margin: 0.85em 0 0.4em;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.3;
}

.chat-markdown :deep(h1) {
  font-size: 1.05rem;
}

.chat-markdown :deep(h2),
.chat-markdown :deep(h3) {
  font-size: 0.92rem;
}

.chat-markdown :deep(p) {
  margin: 0 0 0.7em;
}

.chat-markdown :deep(p:last-child),
.chat-markdown :deep(ul:last-child),
.chat-markdown :deep(h1:last-child),
.chat-markdown :deep(h2:last-child),
.chat-markdown :deep(h3:last-child) {
  margin-bottom: 0;
}

.chat-markdown :deep(ul) {
  display: flex;
  flex-direction: column;
  gap: 0.35em;
  margin: 0 0 0.75em;
  padding-left: 1.15em;
}

.chat-markdown :deep(li) {
  padding-left: 0.15em;
}

.chat-markdown :deep(strong) {
  font-weight: 600;
}

.streaming-text-caret {
  display: inline-block;
  width: 8px;
  height: 1.05em;
  margin-left: 2px;
  background: var(--foreground);
  vertical-align: text-bottom;
}

@media (prefers-reduced-motion: reduce) {
  .streaming-text-caret {
    display: none;
  }
}
</style>
