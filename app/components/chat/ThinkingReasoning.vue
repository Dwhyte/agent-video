<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import { splitReasoningLines } from '~/lib/chat/splitReasoning'
import ThinkingState from '~/components/chat/ThinkingState.vue'

const props = withDefaults(
  defineProps<{
    reasoning: string
    pending: boolean
    elapsedSeconds?: number | null
  }>(),
  {
    elapsedSeconds: null,
  },
)

const open = ref(false)
const viewportRef = ref<HTMLElement | null>(null)

const done = computed(() => !props.pending)
const expanded = computed(() => (done.value ? open.value : true))
const lines = computed(() => splitReasoningLines(props.reasoning))
const hasReasoning = computed(() => lines.value.length > 0)
const summary = computed(() => {
  const seconds = props.elapsedSeconds

  if (seconds != null && seconds > 0) {
    return `Thought for ${seconds}s`
  }

  return 'Thought'
})

watch(
  lines,
  async () => {
    if (done.value) {
      return
    }

    await nextTick()
    const viewport = viewportRef.value

    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight
    }
  },
  { flush: 'post' },
)

function toggle(): void {
  if (!done.value) {
    return
  }

  open.value = !open.value

  if (open.value && viewportRef.value) {
    viewportRef.value.scrollTop = 0
  }
}
</script>

<template>
  <div class="flex w-full max-w-full flex-col">
    <v-btn
      v-if="done && hasReasoning"
      variant="text"
      density="compact"
      class="text-muted-foreground h-auto min-h-0 justify-start px-0 text-none"
      :aria-expanded="expanded"
      aria-label="Toggle thought"
      @click="toggle"
    >
      <span class="text-[13px] font-medium">{{ summary }}</span>
      <v-icon
        icon="lucide:chevron-down"
        size="12"
        class="ml-1"
        :class="expanded ? 'rotate-180' : undefined"
      />
    </v-btn>

    <ThinkingState v-else-if="pending" label="Thinking…" />

    <div
      v-if="hasReasoning"
      class="tr-collapsible"
      :class="{ 'is-collapsed': !expanded }"
    >
      <div class="min-h-0 overflow-hidden">
        <div
          ref="viewportRef"
          class="tr-viewport mt-1.5 max-h-[180px] overflow-y-auto"
        >
          <p
            v-for="(line, index) in lines"
            :key="`${index}-${line.slice(0, 24)}`"
            class="tr-sentence text-muted-foreground m-0 text-[13px] leading-5"
          >
            {{ line }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tr-collapsible {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition:
    grid-template-rows 320ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 220ms ease;
}

.tr-collapsible.is-collapsed {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}

.tr-viewport {
  scrollbar-width: none;
}

.tr-viewport::-webkit-scrollbar {
  display: none;
}

.tr-sentence + .tr-sentence {
  margin-top: 4px;
}

.tr-sentence {
  animation: tr-sentence-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes tr-sentence-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tr-collapsible,
  .tr-sentence {
    transition: none;
    animation: none;
  }
}
</style>
