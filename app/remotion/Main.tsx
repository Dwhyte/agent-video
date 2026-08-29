// @ts-nocheck
import { AbsoluteFill, Sequence, Video } from 'remotion'

import {
  pictureStarts,
  secondsToFrames,
  type RemotionInputProps,
} from '~/remotion/types'

export type MainProps = RemotionInputProps

export function Main({ fps, size, tracks, fallbackSrc }: MainProps) {
  const starts = pictureStarts(tracks.picture)

  return (
    <AbsoluteFill style={{ backgroundColor: '#0a0a0a' }}>
      {tracks.picture.map((item) => {
        const from = secondsToFrames(starts.get(item.id) ?? 0, fps)
        const durationInFrames = secondsToFrames(item.length, fps)
        const src = item.src ?? fallbackSrc ?? undefined

        if (!src) {
          return null
        }

        return (
          <Sequence key={item.id} from={from} durationInFrames={durationInFrames}>
            <AbsoluteFill>
              <Video
                src={src}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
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
                  fontSize: Math.round(size.width * 0.045),
                  fontWeight: 700,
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
