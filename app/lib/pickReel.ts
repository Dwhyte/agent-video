export type VideoProbe = { duration: number | null; width: number | null; height: number | null };

/**
 * Which video is the reel: the longest vertical one, else the longest of any shape, else the first.
 * Videos whose metadata couldn't be read count as zero length.
 */
export function pickReel<T extends { id: string; probe: VideoProbe }>(videos: T[]): T | null {
  const length = (video: T): number => video.probe.duration ?? 0;
  const vertical = videos.filter((video) => (video.probe.height ?? 0) > (video.probe.width ?? 0));
  const pool = vertical.length > 0 ? vertical : videos;

  return pool.reduce<T | null>((best, video) => (best === null || length(video) > length(best) ? video : best), null);
}
