export const FILMSTRIP_FRAME_COUNT = 8

export function filmstripTime(index: number, duration: number): number {
  return index * duration / FILMSTRIP_FRAME_COUNT
}
