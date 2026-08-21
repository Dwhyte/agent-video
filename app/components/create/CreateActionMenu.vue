<script setup lang="ts">
import IconifyIcon from '~/components/IconifyIcon.vue'

const emit = defineEmits<{
  upload: []
  newProject: []
}>()

type ActionRow = {
  id: string
  label: string
  icon: string
  iconColor: string
  iconBackground: string
  disabled?: boolean
}

const actions: ActionRow[] = [
  {
    id: 'upload',
    label: 'Upload footage',
    icon: 'lucide:upload',
    iconColor: '#059669',
    iconBackground: '#05966926',
  },
  {
    id: 'link',
    label: 'Paste a link',
    icon: 'lucide:link',
    iconColor: '#7c3aed',
    iconBackground: '#7c3aed26',
    disabled: true,
  },
  {
    id: 'project',
    label: 'New project',
    icon: 'lucide:folder-plus',
    iconColor: '#2563eb',
    iconBackground: '#2563eb26',
  },
]

function onAction(action: ActionRow): void {
  if (action.disabled) {
    return
  }

  if (action.id === 'upload') {
    emit('upload')
  }

  if (action.id === 'project') {
    emit('newProject')
  }
}
</script>

<template>
  <div class="flex flex-col gap-1 py-2">
    <button
      v-for="action in actions"
      :key="action.id"
      type="button"
      class="flex items-center gap-4 rounded-2xl px-2 py-3 text-left transition-colors"
      :class="action.disabled ? 'cursor-not-allowed opacity-45' : 'hover:bg-[#f2f2f5]'"
      :disabled="action.disabled"
      @click="onAction(action)"
    >
      <div
        class="flex size-11 shrink-0 items-center justify-center rounded-2xl"
        :style="{ backgroundColor: action.iconBackground }"
      >
        <IconifyIcon
          :name="action.icon"
          class="size-5"
          :style="{ color: action.iconColor }"
        />
      </div>
      <span class="text-base font-semibold text-foreground">
        {{ action.label }}
      </span>
    </button>
  </div>
</template>
