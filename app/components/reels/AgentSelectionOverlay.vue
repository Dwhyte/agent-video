<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

const props = defineProps<{
  x: number
  y: number
  text: string
  committed: boolean
  draggable?: boolean
}>()

const emit = defineEmits<{
  'update:x': [value: number]
  'update:y': [value: number]
  dragEnd: [payload: { x: number; y: number }]
}>()

const rootRef = ref<HTMLElement | null>(null)
const dragging = ref(false)

let pointerId: number | null = null

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value * 10) / 10))
}

function positionFromPointer(event: PointerEvent): { x: number; y: number } | null {
  const bounds = rootRef.value?.offsetParent as HTMLElement | null

  if (!bounds) {
    return null
  }

  const rect = bounds.getBoundingClientRect()

  if (rect.width <= 0 || rect.height <= 0) {
    return null
  }

  return {
    x: clampPercent(((event.clientX - rect.left) / rect.width) * 100),
    y: clampPercent(((event.clientY - rect.top) / rect.height) * 100),
  }
}

function onHandlePointerDown(event: PointerEvent): void {
  if (!props.draggable || props.committed) {
    return
  }

  dragging.value = true
  pointerId = event.pointerId
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  event.preventDefault()
  event.stopPropagation()
}

function onHandlePointerMove(event: PointerEvent): void {
  if (!dragging.value || pointerId !== event.pointerId) {
    return
  }

  const next = positionFromPointer(event)

  if (!next) {
    return
  }

  emit('update:x', next.x)
  emit('update:y', next.y)
}

function onHandlePointerUp(event: PointerEvent): void {
  if (!dragging.value || pointerId !== event.pointerId) {
    return
  }

  dragging.value = false
  pointerId = null

  const next = positionFromPointer(event)

  if (next) {
    emit('dragEnd', next)
  }
}

onBeforeUnmount(() => {
  dragging.value = false
  pointerId = null
})
</script>

<template>
  <div
    ref="rootRef"
    class="agent-selection-overlay pointer-events-none absolute z-30 transition-all duration-300"
    :class="committed ? 'opacity-0 scale-105' : 'opacity-100 scale-100'"
    :style="{
      left: `${x}%`,
      top: `${y}%`,
      transform: 'translate(-50%, -50%)',
    }"
  >
    <div
      class="relative rounded-lg border-2 px-3 py-2 text-center text-sm font-semibold text-white shadow-lg"
      :class="committed ? 'border-emerald-400/80 bg-emerald-500/20' : 'border-sky-400 bg-sky-500/15'"
    >
      <button
        v-if="draggable && !committed"
        type="button"
        class="border-sky-300/80 bg-sky-400/30 pointer-events-auto absolute -right-2 -top-2 size-4 cursor-grab rounded-full border active:cursor-grabbing"
        aria-label="Drag caption position"
        @pointerdown="onHandlePointerDown"
        @pointermove="onHandlePointerMove"
        @pointerup="onHandlePointerUp"
        @pointercancel="onHandlePointerUp"
      />
      <button
        v-if="draggable && !committed"
        type="button"
        class="border-sky-300/80 bg-sky-400/30 pointer-events-auto absolute -bottom-2 -left-2 size-4 cursor-grab rounded-full border active:cursor-grabbing"
        aria-label="Drag caption position"
        @pointerdown="onHandlePointerDown"
        @pointermove="onHandlePointerMove"
        @pointerup="onHandlePointerUp"
        @pointercancel="onHandlePointerUp"
      />
      {{ text }}
    </div>
  </div>
</template>

<style scoped>
.agent-selection-overlay {
  animation: agent-selection-in 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes agent-selection-in {
  from {
    opacity: 0;
    scale: 0.92;
  }

  to {
    opacity: 1;
    scale: 1;
  }
}
</style>
