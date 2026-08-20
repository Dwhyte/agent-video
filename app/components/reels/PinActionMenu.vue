<script setup lang="ts">
import type { PinActionTag } from '@prisma/client'
import StageMenu from '~/components/stage/StageMenu.vue'
import StageMenuItem from '~/components/stage/StageMenuItem.vue'

const props = withDefaults(
  defineProps<{
    timestampStart: number
    disabled?: boolean
    location?:
      | 'top'
      | 'bottom'
      | 'start'
      | 'end'
      | 'top start'
      | 'top end'
      | 'bottom start'
      | 'bottom end'
  }>(),
  {
    location: 'bottom end',
  },
)

const open = defineModel<boolean>({ default: false })

const emit = defineEmits<{
  select: [payload: { actionTag: PinActionTag; timestampStart: number }]
}>()

type PinActionItem = {
  value: PinActionTag
  label: string
  icon: string
}

const cutTypeActions: PinActionItem[] = [
  { value: 'trim', label: 'Trim', icon: 'lucide:scissors' },
  { value: 'retime_speed', label: 'Retime / Speed', icon: 'lucide:gauge' },
  { value: 'caption_edit', label: 'Caption Edit', icon: 'lucide:captions' },
  { value: 'transition_swap', label: 'Transition Swap', icon: 'lucide:blend' },
]

const brollActions: PinActionItem[] = [
  { value: 'add_broll', label: 'Add B-roll', icon: 'lucide:image-plus' },
  { value: 'remove_broll', label: 'Remove B-roll', icon: 'lucide:image-off' },
]

function handleSelect(actionTag: PinActionTag): void {
  emit('select', {
    actionTag,
    timestampStart: props.timestampStart,
  })
}
</script>

<template>
  <StageMenu v-model="open" :location="location" :disabled="disabled">
    <template #activator="{ props: activatorProps }">
      <slot name="activator" :props="activatorProps" />
    </template>

    <StageMenuItem
      v-for="action in cutTypeActions"
      :key="action.value"
      :icon="action.icon"
      :label="action.label"
      @select="handleSelect(action.value)"
    />

    <v-divider class="stage-menu__divider" />

    <StageMenuItem
      v-for="action in brollActions"
      :key="action.value"
      :icon="action.icon"
      :label="action.label"
      @select="handleSelect(action.value)"
    />
  </StageMenu>
</template>
