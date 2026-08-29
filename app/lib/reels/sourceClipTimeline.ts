import { formatTimestamp } from '~/lib/mediaUpload'
import type { TimelineClip } from '~/lib/reels/timelineFixture'
import type { ReelSourceClip } from '~/types/reel'

export function timelineClipFromSource(source: ReelSourceClip): TimelineClip {
  const isVideo = source.mimeType.startsWith('video/')
  const duration = source.durationSeconds ?? 3
  const durationLabel =
    isVideo && source.durationSeconds !== null
      ? formatTimestamp(source.durationSeconds)
      : 'still'

  return {
    id: source.id,
    caption: source.originalFilename.replace(/\.[^.]+$/, ''),
    meta: `${source.originalFilename} · ${durationLabel}`,
    kind: isVideo ? 'take' : 'still',
    file: source.originalFilename,
    caps: 0,
    src: duration,
  }
}

export function timelineClipsFromSources(
  sources: ReelSourceClip[],
): TimelineClip[] {
  return [...sources]
    .sort((left, right) => left.sort - right.sort)
    .map(timelineClipFromSource)
}
