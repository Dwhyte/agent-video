export type VideoProbe = { duration: number | null; width: number | null; height: number | null };

const STYLE_NAME = /style|reference|example|inspo|inspiration|(^|[^a-z])refs?([^a-z]|$)/i;

/** Named like a look to copy rather than footage to cut ("Editing Style.MP4", "ref_01.mov"). */
export function looksLikeStyleRef(name: string): boolean {
  return STYLE_NAME.test(name.replace(/\.[^.]+$/, ""));
}

export function isVertical(probe: VideoProbe): boolean {
  return (probe.height ?? 0) > (probe.width ?? 0);
}

/**
 * Best guess at the reel: the longest vertical video that isn't named like a style reference.
 * Falls back to any non-reference, then any vertical, then any video. Videos whose metadata
 * couldn't be read count as zero length.
 */
export function pickReel<T extends { id: string; name: string; probe: VideoProbe }>(videos: T[]): T | null {
  const length = (video: T): number => video.probe.duration ?? 0;
  const footage = videos.filter((video) => !looksLikeStyleRef(video.name));
  const pools = [
    footage.filter((video) => isVertical(video.probe)),
    footage,
    videos.filter((video) => isVertical(video.probe)),
    videos,
  ];
  const pool = pools.find((candidates) => candidates.length > 0) ?? [];

  return pool.reduce<T | null>((best, video) => (best === null || length(video) > length(best) ? video : best), null);
}
