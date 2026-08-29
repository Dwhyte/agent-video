// @ts-nocheck
import { Player, type PlayerRef } from '@remotion/player'
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

import { Main } from '~/remotion/Main'
import { secondsToFrames, type RemotionInputProps } from '~/remotion/types'

type PlayerViewProps = {
  inputProps: RemotionInputProps
  onFrameUpdate?: (frame: number) => void
  onPlay?: () => void
  onPause?: () => void
  onMutedChange?: (muted: boolean) => void
}

export const PlayerView = forwardRef<PlayerRef, PlayerViewProps>(function PlayerView(
  { inputProps, onFrameUpdate, onPlay, onPause, onMutedChange },
  ref,
) {
  const playerRef = useRef<PlayerRef>(null)
  const durationInFrames = secondsToFrames(inputProps.duration, inputProps.fps)

  useImperativeHandle(ref, () => playerRef.current as PlayerRef, [])

  useEffect(() => {
    const player = playerRef.current

    if (!player) {
      return
    }

    const handleFrame = (event: { detail: { frame: number } }): void => {
      onFrameUpdate?.(event.detail.frame)
    }
    const handlePlay = (): void => {
      onPlay?.()
    }
    const handlePause = (): void => {
      onPause?.()
    }
    const handleMute = (event: { detail: { isMuted: boolean } }): void => {
      onMutedChange?.(event.detail.isMuted)
    }

    player.addEventListener('frameupdate', handleFrame)
    player.addEventListener('play', handlePlay)
    player.addEventListener('pause', handlePause)
    player.addEventListener('mutechange', handleMute)

    return () => {
      player.removeEventListener('frameupdate', handleFrame)
      player.removeEventListener('play', handlePlay)
      player.removeEventListener('pause', handlePause)
      player.removeEventListener('mutechange', handleMute)
    }
  }, [onFrameUpdate, onPlay, onPause, onMutedChange])

  return (
    <Player
      ref={playerRef}
      component={Main}
      inputProps={inputProps}
      durationInFrames={durationInFrames}
      fps={inputProps.fps}
      compositionWidth={inputProps.size.width}
      compositionHeight={inputProps.size.height}
      style={{
        width: '100%',
        height: '100%',
      }}
      controls={false}
      clickToPlay={false}
      spaceKeyToPlayOrPause={false}
    />
  )
})
