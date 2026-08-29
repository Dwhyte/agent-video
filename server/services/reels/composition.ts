export {
  compositionFromSourceClips,
  durationFromPictureTrack,
  normalize,
  resolve,
  validate,
  CompositionError,
  applyPatches,
  execute,
  mapPin,
  fixtureDocument,
  hydrateRemotionProps,
  hydrateRemotionPropsSync,
} from './composition/index'

export type {
  CompositionDocument,
  RemotionInputProps,
  SourceClipForComposition,
} from './composition/index'
