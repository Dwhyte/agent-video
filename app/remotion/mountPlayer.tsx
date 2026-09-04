// @ts-nocheck
import { PlayerView, type PlayerPosterProps } from '~/remotion/PlayerView'
import type { RemotionInputProps } from '~/remotion/types'
import type { PlayerRef } from '@remotion/player'
import { createRoot, type Root } from 'react-dom/client'

type PlayerMount = {
  root: Root
  getPlayerRef: () => PlayerRef | null
  render: (inputProps: RemotionInputProps, poster?: PlayerPosterProps) => void
  unmount: () => void
}

type PlayerCallbacks = {
  onFrameUpdate?: (seconds: number) => void
  onPlay?: () => void
  onPause?: () => void
  onMutedChange?: (muted: boolean) => void
}

export function mountRemotionPlayer(
  element: HTMLElement,
  callbacks: PlayerCallbacks,
): PlayerMount {
  const root = createRoot(element)
  let playerRef: PlayerRef | null = null

  const render = (
    inputProps: RemotionInputProps,
    poster?: PlayerPosterProps,
  ): void => {
    root.render(
      <PlayerView
        ref={(instance) => {
          playerRef = instance
        }}
        inputProps={inputProps}
        posterUrl={poster?.posterUrl}
        posterVideoUrl={poster?.posterVideoUrl}
        onFrameUpdate={(frame) => {
          callbacks.onFrameUpdate?.(frame / inputProps.fps)
        }}
        onPlay={() => {
          callbacks.onPlay?.()
        }}
        onPause={() => {
          callbacks.onPause?.()
        }}
        onMutedChange={(muted) => {
          callbacks.onMutedChange?.(muted)
        }}
      />,
    )
  }

  return {
    root,
    getPlayerRef: () => playerRef,
    render,
    unmount: () => {
      playerRef?.pause()
      root.unmount()
      playerRef = null
    },
  }
}
