// @ts-nocheck
import { Player, type PlayerRef, type RenderPoster } from '@remotion/player'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { AbsoluteFill } from 'remotion'

import { posterSeekSeconds } from '~/lib/reelPlayerPoster'
import { Main } from '~/remotion/Main'
import { secondsToFrames, type RemotionInputProps } from '~/remotion/types'

export type PlayerPosterProps = {
  posterUrl?: string | null
  posterVideoUrl?: string | null
}

type PlayerViewProps = PlayerPosterProps & {
  inputProps: RemotionInputProps
  onFrameUpdate?: (frame: number) => void
  onPlay?: () => void
  onPause?: () => void
  onMutedChange?: (muted: boolean) => void
}

function PosterMedia({
  imageUrl,
  videoUrl,
}: {
  imageUrl?: string | null
  videoUrl?: string | null
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current

    if (!video || !videoUrl) {
      return
    }

    const seekToCover = (): void => {
      video.currentTime = posterSeekSeconds(video.duration)
    }

    video.addEventListener('loadedmetadata', seekToCover)

    if (video.readyState >= 1) {
      seekToCover()
    }

    return () => {
      video.removeEventListener('loadedmetadata', seekToCover)
    }
  }, [videoUrl])

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    )
  }

  if (videoUrl) {
    return (
      <video
        ref={videoRef}
        src={videoUrl}
        muted
        playsInline
        preload="auto"
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    )
  }

  return null
}

export const PlayerView = forwardRef<PlayerRef, PlayerViewProps>(function PlayerView(
  {
    inputProps,
    posterUrl,
    posterVideoUrl,
    onFrameUpdate,
    onPlay,
    onPause,
    onMutedChange,
  },
  ref,
) {
  const playerRef = useRef<PlayerRef>(null)
  const [showCover, setShowCover] = useState(true)
  const durationInFrames = secondsToFrames(inputProps.duration, inputProps.fps)
  const firstPictureSrc = inputProps.tracks.picture[0]?.src ?? null
  const hasPoster = Boolean(posterUrl || posterVideoUrl)

  useImperativeHandle(ref, () => playerRef.current as PlayerRef, [])

  useEffect(() => {
    setShowCover(true)
  }, [firstPictureSrc, inputProps.duration])

  useEffect(() => {
    const player = playerRef.current

    if (!player) {
      return
    }

    const handleFrame = (event: { detail: { frame: number } }): void => {
      if (event.detail.frame > 1) {
        setShowCover(false)
      }

      onFrameUpdate?.(event.detail.frame)
    }
    const handlePlay = (): void => {
      setShowCover(false)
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

  const renderPoster = useCallback<RenderPoster>(() => {
    if (!hasPoster) {
      return null
    }

    return (
      <AbsoluteFill>
        <PosterMedia imageUrl={posterUrl} videoUrl={posterVideoUrl} />
      </AbsoluteFill>
    )
  }, [hasPoster, posterUrl, posterVideoUrl])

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
      renderPoster={renderPoster}
      showPosterWhenUnplayed={showCover && hasPoster}
    />
  )
})
