<script setup lang="ts">
import type { RemotionInputProps } from '~/remotion/types'

const props = defineProps<{
  composition: RemotionInputProps | null | undefined
  captionDraft: {
    id: string
    start: number
    duration: number
    text: string
    x: number
    y: number
    fontSize?: number
    committed: boolean
  } | null
}>()

const mergedProps = computed((): RemotionInputProps | null => {
  const base = props.composition

  if (!base) {
    return null
  }

  const draft = props.captionDraft

  if (!draft || draft.committed) {
    return base
  }

  const captions = [...base.tracks.caption]
  const existingIndex = captions.findIndex((item) => item.id === draft.id)

  const nextCaption = {
    id: draft.id,
    start: draft.start,
    duration: draft.duration,
    text: draft.text,
    x: draft.x,
    y: draft.y,
    fontSize: draft.fontSize,
  }

  if (existingIndex === -1) {
    captions.push(nextCaption)
  } else {
    captions[existingIndex] = nextCaption
  }

  return {
    ...base,
    tracks: {
      ...base.tracks,
      caption: captions,
      speech: base.tracks.speech ?? [],
    },
  }
})

defineExpose({
  mergedProps,
})
</script>

<template>
  <slot :merged-props="mergedProps" />
</template>
