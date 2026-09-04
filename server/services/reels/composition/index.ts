export {
  compositionFromSourceClips,
  durationFromPictureTrack,
  normalize,
  resolve,
  validate,
  CompositionError,
} from './document'
export { applyPatches, execute } from './ops'
export { mapPin } from './pinMapper'
export { fixtureDocument } from './fixture'
export { hydrateRemotionProps, hydrateRemotionPropsSync } from './hydrate'
export type {
  AudioItem,
  CaptionItem,
  CaptionStyle,
  CompositionDocument,
  CompositionExecuteOp,
  CompositionPatch,
  OverlayItem,
  PictureItem,
  PinMapResult,
  RemotionInputProps,
  SourceClipForComposition,
  SourceClipForHydration,
  SpeechItem,
} from './types'
