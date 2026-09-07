<script setup lang="ts">
import { useOverlayScrollbar } from '~/composables/useOverlayScrollbar'
import type { RemotionSpeechItem } from '~/remotion/types'

const { scrollbarActive, revealScrollbar } = useOverlayScrollbar()

const props = defineProps<{
  speech: RemotionSpeechItem[]
  transcribing?: boolean
  failed?: boolean
  headline?: string | null
}>()

const grouped = computed(() => {
  const included = props.speech.filter((line) => line.included)
  const excluded = props.speech.filter((line) => !line.included)

  return { included, excluded }
})

const progressLabel = computed(
  () => props.headline?.trim() || 'Transcribing your takes…',
)
</script>

<template>
  <div
    class="scrollbar-overlay flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4"
    :class="scrollbarActive ? 'is-scrolling' : undefined"
    @wheel.passive="revealScrollbar"
    @touchmove.passive="revealScrollbar"
  >
    <div
      v-if="transcribing"
      class="border-border bg-muted/30 flex items-center gap-3 rounded-lg border px-3 py-3"
    >
      <v-progress-circular
        indeterminate
        color="primary"
        size="20"
        width="2"
      />
      <div class="min-w-0">
        <p class="text-foreground m-0 text-sm font-medium">
          Transcribing
        </p>
        <p class="text-muted-foreground m-0 mt-0.5 text-xs">
          {{ progressLabel }}
        </p>
      </div>
    </div>

    <v-alert
      v-else-if="failed && headline"
      type="error"
      variant="tonal"
      rounded="lg"
    >
      {{ headline }}
    </v-alert>

    <div
      v-else-if="speech.length === 0"
      class="text-muted-foreground text-sm"
    >
      Nothing read yet. Transcribe and the words land here as they come in.
    </div>

    <template v-if="speech.length > 0">
      <section v-if="grouped.included.length > 0">
        <h3 class="text-foreground m-0 mb-2 text-xs font-semibold uppercase tracking-wide">
          In the cut
        </h3>
        <div class="flex flex-col gap-2">
          <div
            v-for="line in grouped.included"
            :key="line.id"
            class="border-border rounded-lg border px-3 py-2 text-sm"
          >
            <span class="text-muted-foreground mr-2 tabular-nums text-xs">
              {{ line.start.toFixed(1) }}s
            </span>
            {{ line.text }}
          </div>
        </div>
      </section>

      <section v-if="grouped.excluded.length > 0">
        <h3 class="text-foreground m-0 mb-2 text-xs font-semibold uppercase tracking-wide">
          Not used
        </h3>
        <div class="flex flex-col gap-2">
          <div
            v-for="line in grouped.excluded"
            :key="line.id"
            class="border-border bg-muted/30 rounded-lg border px-3 py-2 text-sm"
          >
            <span class="text-muted-foreground mr-2 tabular-nums text-xs">
              {{ line.start.toFixed(1) }}s
            </span>
            <span class="text-muted-foreground line-through">{{ line.text }}</span>
            <p v-if="line.reason" class="text-muted-foreground m-0 mt-1 text-xs">
              {{ line.reason }}
            </p>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
