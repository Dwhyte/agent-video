<script setup lang="ts">
import { mountRemotionPlayer } from '~/remotion/mountPlayer'
import type { RemotionInputProps } from '~/remotion/types'

const props = defineProps<{
  inputProps: RemotionInputProps
  posterUrl?: string | null
  posterVideoUrl?: string | null
}>()

const emit = defineEmits<{
  frameUpdate: [seconds: number]
  playingChange: [playing: boolean]
  mutedChange: [muted: boolean]
  durationChange: [seconds: number]
}>()

const mountRef = ref<HTMLElement | null>(null)
let playerMount: ReturnType<typeof mountRemotionPlayer> | null = null

function renderPlayer(): void {
  if (!mountRef.value) {
    return
  }

  if (!playerMount) {
    playerMount = mountRemotionPlayer(mountRef.value, {
      onFrameUpdate: (seconds) => emit('frameUpdate', seconds),
      onPlay: () => emit('playingChange', true),
      onPause: () => emit('playingChange', false),
      onMutedChange: (muted) => emit('mutedChange', muted),
    })
  }

  playerMount.render(props.inputProps, {
    posterUrl: props.posterUrl,
    posterVideoUrl: props.posterVideoUrl,
  })
  emit('durationChange', props.inputProps.duration)
}

watch(
  () => [props.inputProps, props.posterUrl, props.posterVideoUrl] as const,
  () => {
    renderPlayer()
  },
  { deep: true },
)

onMounted(() => {
  renderPlayer()
})

onBeforeUnmount(() => {
  playerMount?.unmount()
  playerMount = null
})

function pause(): void {
  playerMount?.getPlayerRef()?.pause()
}

function togglePlay(): void {
  const playerRef = playerMount?.getPlayerRef()

  if (!playerRef) {
    return
  }

  if (playerRef.isPlaying()) {
    playerRef.pause()
  } else {
    playerRef.play()
  }
}

function toggleMute(): void {
  const playerRef = playerMount?.getPlayerRef()

  if (!playerRef) {
    return
  }

  if (playerRef.isMuted()) {
    playerRef.unmute()
  } else {
    playerRef.mute()
  }
}

function seekTo(seconds: number): void {
  const playerRef = playerMount?.getPlayerRef()

  if (!playerRef) {
    return
  }

  const frame = Math.round(seconds * props.inputProps.fps)
  playerRef.seekTo(frame)
  emit('frameUpdate', seconds)
}

defineExpose({
  pause,
  togglePlay,
  toggleMute,
  seekTo,
})
</script>

<template>
  <div ref="mountRef" class="size-full" />
</template>
