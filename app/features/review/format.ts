/** Small display helpers shared by the player panels. */

export function relativeUpdated(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const delta = Date.now() - date.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (delta < minute) {
    return "just now";
  }

  if (delta < hour) {
    const minutes = Math.floor(delta / minute);
    return minutes === 1 ? "1 min ago" : `${minutes} min ago`;
  }

  if (delta < day) {
    const hours = Math.floor(delta / hour);
    return hours === 1 ? "1h ago" : `${hours}h ago`;
  }

  const days = Math.floor(delta / day);

  return days === 1 ? "yesterday" : `${days}d ago`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) {
    return `${Math.max(0, Math.round(bytes))} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  const megabytes = bytes / (1024 * 1024);

  return megabytes >= 10 ? `${Math.round(megabytes)} MB` : `${megabytes.toFixed(1)} MB`;
}

export function connectionPlatform(kind: string): string {
  if (kind === "chatgpt" || kind === "codex") {
    return "ChatGPT";
  }

  if (kind === "claude") {
    return "Claude";
  }

  if (kind === "grok" || kind === "grok_bot") {
    return "Grok";
  }

  return "Agent";
}
