<script setup lang="ts">
import type { PinActionTag } from '@prisma/client'
import type { AskPin, PinDraft } from '~/stores/reelAsk'
import { PIN_ACTION_OPTIONS, formatTimestamp } from '~/lib/mediaUpload'

withDefaults(
  defineProps<{
    pin: AskPin | PinDraft
    removable?: boolean
    compact?: boolean
  }>(),
  {
    removable: false,
    compact: false,
  },
)

const emit = defineEmits<{
  remove: []
}>()

function actionLabel(actionTag: string): string {
  return PIN_ACTION_OPTIONS.find((option) => option.value === actionTag)?.label ?? actionTag.replaceAll('_', ' ')
}
</script>

<template>
  <div
    class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-white"
    :class="compact ? 'text-xs' : 'text-sm'"
  >
    <span class="tabular-nums text-white/70">{{ formatTimestamp(pin.timestampStart) }}</span>
    <span class="font-medium">{{ actionLabel(pin.actionTag) }}</span>
    <v-btn
      v-if="removable"
      icon="lucide:x"
      variant="text"
      size="x-small"
      density="compact"
      class="text-white/70"
      aria-label="Remove pin"
      @click="emit('remove')"
    />
  </div>
</template>
