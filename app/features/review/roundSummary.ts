// Same as formatTimestamp in lib/mediaPreview; kept local so this stays a pure, testable module.
function formatTimestamp(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${(whole % 60).toString().padStart(2, "0")}`;
}

/**
 * The line above a delivered version when the agent didn't send its own summary.
 *
 * - All fixed:   "V3 is ready. Both notes are fixed, and the total stays at 0:41."
 * - Some missed: "V3 is ready. 1 of 2 notes fixed. Now 0:39, was 0:41."
 */
export function roundSummary(input: {
  versionLabel: string;
  total: number;
  fixed: number;
  resultSeconds: number | null;
  sourceSeconds: number | null;
}): string {
  const { versionLabel, total, fixed } = input;
  const head = `${versionLabel} is ready.`;
  const allFixed = fixed >= total;
  const body = allFixed
    ? total === 1
      ? "The note is fixed"
      : total === 2
        ? "Both notes are fixed"
        : `All ${total} notes are fixed`
    : `${fixed} of ${total} notes fixed`;

  const after = input.resultSeconds ? formatTimestamp(input.resultSeconds) : null;
  const before = input.sourceSeconds ? formatTimestamp(input.sourceSeconds) : null;

  if (total === 0) {
    return after && before && after !== before ? `${head} Now ${after}, was ${before}.` : head;
  }

  if (!after || !before) {
    return `${head} ${body}.`;
  }

  if (after === before) {
    return `${head} ${body}, and the total stays at ${after}.`;
  }

  return `${head} ${body}. Now ${after}, was ${before}.`;
}
