<script setup lang="ts">
type PipelineStepState = 'pending' | 'live' | 'done'

const props = defineProps<{
  clipCount: number
  isTranscribing: boolean
  hasSpeech: boolean
}>()

const clipLabel = computed(() => {
  const count = Math.max(props.clipCount, 1)

  return count === 1 ? '1 clip' : `${count} clips`
})

const readStepState = computed((): PipelineStepState => {
  if (props.hasSpeech) {
    return 'done'
  }

  if (props.isTranscribing) {
    return 'live'
  }

  return 'pending'
})

const steps = computed(() => [
  {
    key: 'read',
    label: `Read your ${clipLabel.value}`,
    state: readStepState.value,
  },
  {
    key: 'match',
    label: 'Match up the repeat takes',
    state: 'pending' as PipelineStepState,
  },
  {
    key: 'pick',
    label: 'Pick a take for each line',
    state: 'pending' as PipelineStepState,
  },
])

function stepCircleClass(state: PipelineStepState): string {
  if (state === 'done') {
    return 'border-foreground bg-foreground text-background'
  }

  if (state === 'live') {
    return 'border-primary text-primary'
  }

  return 'border-muted-foreground/40 text-transparent'
}
</script>

<template>
  <div
    class="border-border bg-muted/40 flex flex-col gap-2.5 rounded-xl border px-3 py-3"
  >
    <div
      v-for="step in steps"
      :key="step.key"
      class="flex items-center gap-2.5"
    >
      <span
        class="flex size-4 shrink-0 items-center justify-center rounded-full border"
        :class="stepCircleClass(step.state)"
      >
        <v-icon
          v-if="step.state === 'done'"
          icon="lucide:check"
          size="10"
        />
        <v-progress-circular
          v-else-if="step.state === 'live'"
          indeterminate
          color="primary"
          size="12"
          width="2"
        />
      </span>
      <span
        class="text-sm leading-snug"
        :class="
          step.state === 'pending'
            ? 'text-muted-foreground'
            : 'text-foreground'
        "
      >
        {{ step.label }}
      </span>
    </div>
  </div>
</template>
