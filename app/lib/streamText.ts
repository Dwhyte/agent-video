/** Delay between tokens (a word or the space after it) when an agent message streams in. */
export const STREAM_STEP_MS = 18;

/** How long the given texts take to stream in, back to back. */
export function streamMs(...texts: string[]): number {
  return texts.reduce((total, text) => total + text.split(/(\s+)/).filter(Boolean).length * STREAM_STEP_MS, 0);
}
