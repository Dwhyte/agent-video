import type { ProjectFirstCut } from "~/features/review/projectPage";

// Agent activity or a copied prompt older than this no longer counts as "making V1".
const STALE_MS = 2 * 60 * 60 * 1000;

function copiedKey(projectId: string): string {
  return `evie:first-cut-copied:${projectId}`;
}

function readCopied(projectId: string): number | null {
  try {
    const raw = window.localStorage.getItem(copiedKey(projectId));
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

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
 * - "making": the prompt was copied here, or the agent has touched the project over MCP (2a·6).
 * The clock starts at whichever came first.
 */
export function useFirstCut(projectId: Ref<string>, firstCut: Ref<ProjectFirstCut | null>) {
  const copiedAt = ref<number | null>(null);
  const now = ref(Date.now());
  let clock: ReturnType<typeof setInterval> | undefined;

  onMounted(() => {
    copiedAt.value = readCopied(projectId.value);
  });
  watch(projectId, (id) => {
    copiedAt.value = import.meta.client ? readCopied(id) : null;
  });

  const startedAt = computed<number | null>(() => {
    const cut = firstCut.value;

    if (!cut) {
      return null;
    }

    const fresh = (at: number | null): at is number => at !== null && now.value - at < STALE_MS;
    const agentLive = fresh(cut.agentLastAt);
    const starts = [agentLive ? cut.agentFirstAt : null, fresh(copiedAt.value) ? copiedAt.value : null].filter(
      (at): at is number => at !== null,
    );

    return starts.length > 0 ? Math.min(...starts) : null;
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

  function markCopied(): void {
    const at = Date.now();
    copiedAt.value = at;
    now.value = at;

    try {
      window.localStorage.setItem(copiedKey(projectId.value), String(at));
    } catch {
      // Private mode / blocked storage: the state still flips for this visit.
    }
  }

  return { phase, startedAt, elapsed, markCopied };
}
