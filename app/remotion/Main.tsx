// @ts-nocheck
import { AbsoluteFill, Sequence, Video } from 'remotion'

import {
  pictureStarts,
  secondsToFrames,
  type RemotionInputProps,
} from '~/remotion/types'

export type MainProps = RemotionInputProps

function captionFontSize(
  item: RemotionInputProps['tracks']['caption'][number],
  size: RemotionInputProps['size'],
  captionStyle?: RemotionInputProps['captionStyle'],
): number {
  if (item.fontSize != null && item.fontSize > 0) {
    return item.fontSize
  }

  if (captionStyle?.fontSize != null && captionStyle.fontSize > 0) {
    return captionStyle.fontSize
  }

  return Math.round(size.width * 0.045)
}

function captionWeight(captionStyle?: RemotionInputProps['captionStyle']): number {
  return captionStyle?.weight ?? 700
}

export function Main({ fps, size, tracks, fallbackSrc, captionStyle }: MainProps) {
  const starts = pictureStarts(tracks.picture)

  return (
    <AbsoluteFill style={{ backgroundColor: '#0a0a0a' }}>
      {tracks.picture.map((item) => {
        const from = secondsToFrames(starts.get(item.id) ?? 0, fps)
        const durationInFrames = secondsToFrames(item.length, fps)
        const src = item.src ?? fallbackSrc ?? undefined
        const inPoint = item.inPoint ?? 0
        const startFrom = secondsToFrames(inPoint, fps)
        const scale = item.transform?.scale ?? 1
        const originX = item.transform?.x ?? 50
        const originY = item.transform?.y ?? 50

        if (!src) {
          return null
        }

        return (
          <Sequence key={item.id} from={from} durationInFrames={durationInFrames}>
            <AbsoluteFill>
              <Video
                src={src}
                startFrom={startFrom}
                playbackRate={item.playbackRate ?? 1}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: scale !== 1 ? `scale(${scale})` : undefined,
                  transformOrigin: `${originX}% ${originY}%`,
                }}
              />
            </AbsoluteFill>
          </Sequence>
        )
      })}

      {tracks.caption.map((caption) => {
        const from = secondsToFrames(caption.start, fps)
        const durationInFrames = secondsToFrames(caption.duration, fps)

        return (
          <Sequence key={caption.id} from={from} durationInFrames={durationInFrames}>
            <AbsoluteFill
              style={{
                justifyContent: 'flex-end',
                alignItems: 'center',
                padding: '48px 32px',
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: `${caption.x}%`,
                  top: `${caption.y}%`,
                  transform: 'translate(-50%, -50%)',
                  maxWidth: '88%',
                  color: '#ffffff',
                  fontFamily: 'Inter, system-ui, sans-serif',
                  fontSize: captionFontSize(caption, size, captionStyle),
                  fontWeight: captionWeight(captionStyle),
                  lineHeight: 1.15,
                  textAlign: 'center',
                  textShadow: '0 2px 16px rgba(0,0,0,0.65)',
                }}
              >
                {caption.text}
              </div>
            </AbsoluteFill>
          </Sequence>
        )
      })}

      {tracks.overlay.map((overlay) => {
        const from = secondsToFrames(overlay.start, fps)
        const durationInFrames = secondsToFrames(overlay.duration, fps)

        return (
          <Sequence key={overlay.id} from={from} durationInFrames={durationInFrames}>
            <AbsoluteFill style={{ pointerEvents: 'none' }}>
              <div
                style={{
                  position: 'absolute',
                  left: `${overlay.x}%`,
                  top: `${overlay.y}%`,
                  transform: 'translate(-50%, -50%)',
                  width: overlay.width,
                  opacity: overlay.opacity / 100,
                  borderRadius: 12,
                  border: '2px solid rgba(255,255,255,0.35)',
                  background: 'rgba(255,255,255,0.12)',
                  backdropFilter: 'blur(6px)',
                  color: '#ffffff',
                  fontFamily: 'Inter, system-ui, sans-serif',
                  fontSize: 14,
                  fontWeight: 600,
                  padding: '10px 12px',
                  textAlign: 'center',
                }}
              >
                {overlay.label}
              </div>
            </AbsoluteFill>
          </Sequence>
        )
      })}
    </AbsoluteFill>
  )
}
