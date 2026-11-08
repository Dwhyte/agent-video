export type ConnectionFilter = "all" | "claude" | "codex" | "grok";

export type AgentChoice = "claude" | "codex" | "grok";

export type ListedConnection = {
  id: string;
  name: string;
  kind: string;
  note: string | null;
  createdAt: string | Date;
  lastUsedAt: string | Date | null;
};

const AGENT_NAMES = new Set(["Claude", "Codex", "Grok"]);

export function filterForKind(kind: string): Exclude<ConnectionFilter, "all"> {
  if (kind === "claude") {
    return "claude";
  }

  if (kind === "codex" || kind === "chatgpt") {
    return "codex";
  }

  return "grok";
}

export function usesKey(kind: string): boolean {
  return kind === "codex" || kind === "chatgpt" || kind === "grok_bot";
}

export function agentLabel(kind: string): string {
  if (kind === "claude") {
    return "Claude";
  }

  if (kind === "codex" || kind === "chatgpt") {
    return "Codex";
  }

  return "Grok";
}

export function methodLabel(kind: string): string {
  return usesKey(kind) ? "Key" : "Sign-in";
}

export function apiKind(kind: string): "claude" | "grok" | "chatgpt" | "grok_bot" {
  if (kind === "codex" || kind === "chatgpt") {
    return "chatgpt";
  }

  if (kind === "grok_bot") {
    return "grok_bot";
  }

  if (kind === "grok") {
    return "grok";
  }

  return "claude";
}

export function isDefaultAgentName(name: string): boolean {
  return AGENT_NAMES.has(name.trim());
}

export function lastUsedLabel(value: string | Date | null): { text: string; used: boolean } {
  if (!value) {
    return { text: "Not used yet", used: false };
  }

  const date = new Date(value);
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const yesterday = new Date(start);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date >= start) {
    return { text: `Today, ${time}`, used: true };
  }

  if (date >= yesterday) {
    return { text: `Yesterday, ${time}`, used: true };
  }

  return {
    text: date.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    used: true,
  };
}

export function addedLabel(value: string | Date): string {
  return `Added ${new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
}
