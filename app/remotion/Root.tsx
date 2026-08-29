// @ts-nocheck
import { Composition } from 'remotion'

import { Main } from '~/remotion/Main'
import { secondsToFrames, type RemotionInputProps } from '~/remotion/types'

export const defaultRemotionProps: RemotionInputProps = {
  schema: 1,
  fps: 30,
  size: { width: 1080, height: 1920 },
  duration: 6,
  tracks: {
    picture: [],
    caption: [],
    overlay: [],
    audio: [],
  },
  fallbackSrc: null,
}

export function RemotionRoot() {
  return (
    <Composition
      id="Reel"
      component={Main}
      durationInFrames={secondsToFrames(defaultRemotionProps.duration, defaultRemotionProps.fps)}
      fps={defaultRemotionProps.fps}
      width={defaultRemotionProps.size.width}
      height={defaultRemotionProps.size.height}
      defaultProps={defaultRemotionProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: secondsToFrames(props.duration, props.fps),
        fps: props.fps,
        width: props.size.width,
        height: props.size.height,
      })}
    />
  )
}
