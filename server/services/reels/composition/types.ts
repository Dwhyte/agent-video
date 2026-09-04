import type { PinActionTag } from '@prisma/client'

export type PictureItem = {
  id: string
  sourceClipId: string
  inPoint?: number
  length: number
  playbackRate?: number
  transition?: 'cut' | 'fade' | 'slide'
  transform?: {
    scale: number
    x: number
    y: number
  }
}

export type CaptionItem = {
  id: string
  start: number
  duration: number
  text: string
  x: number
  y: number
  fontSize?: number
  speechId?: string
}

export type SpeechItem = {
  id: string
  sourceClipId: string
  start: number
  end: number
  text: string
  included: boolean
  reason?: string | null
}

export type OverlayItem = {
  id: string
  start: number
  duration: number
  label: string
  x: number
  y: number
  width: number
  opacity: number
  kind?: 'broll' | 'sticker' | 'still'
  sourceClipId?: string
  assetId?: string
}

export type AudioItem = {
  id: string
  start: number
  offset: number
  label: string
  volume: number
  sourceClipId?: string
  duration?: number
}

export type CaptionStyle = {
  preset: 'house' | 'bold' | 'minimal'
  weight: number
  fontSize: number
}

export type CompositionDocument = {
  schema: number
  fps: number
  size: { width: number; height: number }
  duration: number
  captionStyle?: CaptionStyle
  tracks: {
    picture: PictureItem[]
    caption: CaptionItem[]
    speech: SpeechItem[]
    overlay: OverlayItem[]
    audio: AudioItem[]
  }
  locked: string[]
}

export type CompositionPatch = {
  op: string
  path: string
  value?: unknown
}

export type CompositionExecuteOp =
  | { op: 'reorder'; order: string[] }
  | { op: 'trim'; id: string; length: number }
  | { op: 'remove'; id: string }
  | { op: 'retime'; id: string; playbackRate: number; length: number }
  | { op: 'transition'; id: string; transition: 'cut' | 'fade' | 'slide' }
  | { op: 'setWindow'; id: string; inPoint: number; length: number }
  | { op: 'excludeSpeech'; id: string }
  | { op: 'restoreSpeech'; id: string }

export type PinMapResult = {
  status: 'mapped' | 'unmappable'
  reason: string | null
  patches: CompositionPatch[]
  ops: CompositionExecuteOp[]
  resultingCompositionPatch: Record<string, unknown> | null
}

export type SourceClipForComposition = {
  id: string
  durationSeconds: number | null
  sort: number
}

export type SourceClipForHydration = {
  id: string
  storageKey: string
}

export type RemotionPictureItem = PictureItem & { src: string | null }

export type RemotionInputProps = CompositionDocument & {
  fallbackSrc?: string | null
  tracks: CompositionDocument['tracks'] & {
    picture: RemotionPictureItem[]
  }
}

export type PinMapInput = {
  actionTag: PinActionTag
  timestamp: number
  note?: string | null
}
