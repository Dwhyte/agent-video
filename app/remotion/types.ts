export type RemotionPictureItem = {
  id: string
  sourceClipId: string
  length: number
  src: string | null
}

export type RemotionCaptionItem = {
  id: string
  start: number
  duration: number
  text: string
  x: number
  y: number
}

export type RemotionOverlayItem = {
  id: string
  start: number
  duration: number
  label: string
  x: number
  y: number
  width: number
  opacity: number
}

export type RemotionAudioItem = {
  id: string
  start: number
  offset: number
  label: string
  volume: number
}

export type RemotionInputProps = {
  schema: number
  fps: number
  size: { width: number; height: number }
  duration: number
  tracks: {
    picture: RemotionPictureItem[]
    caption: RemotionCaptionItem[]
    overlay: RemotionOverlayItem[]
    audio: RemotionAudioItem[]
  }
  fallbackSrc?: string | null
}

export function secondsToFrames(seconds: number, fps: number): number {
  return Math.max(1, Math.round(seconds * fps))
}

export function pictureStarts(
  picture: RemotionPictureItem[],
): Map<string, number> {
  const starts = new Map<string, number>()
  let cursor = 0

  for (const item of picture) {
    starts.set(item.id, cursor)
    cursor += item.length
  }

  return starts
}
