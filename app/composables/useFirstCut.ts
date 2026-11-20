import type { ProjectFirstCut } from "~/features/review/projectPage";

// Agent activity older than this no longer counts as "making V1".
const STALE_MS = 2 * 60 * 60 * 1000;

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");

  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/**
 * Agent picked, no V1 yet:
 * - "ready": nothing has happened yet (2a·5).
 * - "making": the agent has called our MCP tools on this project in the last 2 hours (2a·6).
 *   The server broadcasts after each of those calls, so this flips live. The clock starts at its first call.
 */
export function useFirstCut(firstCut: Ref<ProjectFirstCut | null>) {
  const now = ref(Date.now());
  let clock: ReturnType<typeof setInterval> | undefined;

  const startedAt = computed<number | null>(() => {
    const cut = firstCut.value;

    if (!cut) {
      return null;
    }

    // Only the agent's own MCP calls on this project count; copying the prompt runs nothing.
    return cut.agentLastAt !== null && now.value - cut.agentLastAt < STALE_MS ? cut.agentFirstAt : null;
  });

  const phase = computed<"ready" | "making" | null>(() => {
    if (!firstCut.value) {
      return null;
    }

    return startedAt.value === null ? "ready" : "making";
  });

  const elapsed = computed(() => (startedAt.value === null ? "" : formatElapsed(now.value - startedAt.value)));

  watch(
    phase,
    (value) => {
      if (!import.meta.client) {
        return;
      }

      if (value === "making" && !clock) {
        clock = setInterval(() => {
          now.value = Date.now();
        }, 1000);
      } else if (value !== "making" && clock) {
        clearInterval(clock);
        clock = undefined;
      }
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    if (clock) {
      clearInterval(clock);
    }
  });

  return { phase, startedAt, elapsed };
}
