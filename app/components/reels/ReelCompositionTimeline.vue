<script setup lang="ts">
import type { RemotionInputProps } from '~/remotion/types'

const props = defineProps<{
  composition: RemotionInputProps | null
  currentTime: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  seek: [seconds: number]
}>()

type TimelineBlock = {
  id: string
  at: number
  len: number
  label: string
}

const duration = computed(() => Math.max(props.composition?.duration ?? 0, 0.1))

const pictureBlocks = computed((): TimelineBlock[] => {
  if (!props.composition) {
    return []
  }

  let cursor = 0

  return props.composition.tracks.picture.map((item, index) => {
    const block = {
      id: item.id,
      at: cursor,
      len: item.length,
      label: `Shot ${index + 1}`,
    }

    cursor += item.length

    return block
  })
})

const captionBlocks = computed((): TimelineBlock[] => {
  if (!props.composition) {
    return []
  }

  return props.composition.tracks.caption.map((item) => ({
    id: item.id,
    at: item.start,
    len: item.duration,
    label: item.text,
  }))
})

const playheadPct = computed(() =>
  Math.min(100, Math.max(0, (props.currentTime / duration.value) * 100)),
)

function blockStyle(block: TimelineBlock): Record<string, string> {
  const left = (block.at / duration.value) * 100
  const width = Math.max((block.len / duration.value) * 100, 1.5)

  return {
    left: `${left}%`,
    width: `${width}%`,
  }
}

function onLaneSeek(event: MouseEvent): void {
  if (props.disabled) {
    return
  }

  const lane = event.currentTarget as HTMLElement
  const rect = lane.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))

  emit('seek', ratio * duration.value)
}
</script>

<template>
  <div
    class="border-border bg-background/95 shrink-0 border-t px-4 py-3 backdrop-blur-sm"
    :class="{ 'pointer-events-none opacity-60': disabled }"
  >
    <div class="mx-auto flex w-full max-w-3xl flex-col gap-2">
      <div class="text-muted-foreground flex items-center justify-between text-[11px] font-medium uppercase tracking-wide">
        <span>Timeline</span>
        <span class="tabular-nums">{{ currentTime.toFixed(1) }}s / {{ duration.toFixed(1) }}s</span>
      </div>

      <div class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2">
          <span class="text-muted-foreground w-10 shrink-0 text-[10px] font-semibold uppercase">
            Pic
          </span>
          <div
            class="bg-muted/50 relative h-7 flex-1 cursor-pointer overflow-hidden rounded-md"
            @click="onLaneSeek"
          >
            <div
              v-for="block in pictureBlocks"
              :key="block.id"
              class="absolute inset-y-1 rounded bg-sky-500/35 px-1"
              :style="blockStyle(block)"
              :title="block.label"
            />
            <div
              class="bg-primary pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2"
              :style="{ left: `${playheadPct}%` }"
            />
          </div>
        </div>

        <div class="flex items-center gap-2">
          <span class="text-muted-foreground w-10 shrink-0 text-[10px] font-semibold uppercase">
            Cap
          </span>
          <div
            class="bg-muted/50 relative h-7 flex-1 cursor-pointer overflow-hidden rounded-md"
            @click="onLaneSeek"
          >
            <div
              v-for="block in captionBlocks"
              :key="block.id"
              class="absolute inset-y-1 truncate rounded bg-violet-500/35 px-1 text-[10px] leading-5 text-white"
              :style="blockStyle(block)"
              :title="block.label"
            >
              {{ block.label }}
            </div>
            <div
              class="bg-primary pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2"
              :style="{ left: `${playheadPct}%` }"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
