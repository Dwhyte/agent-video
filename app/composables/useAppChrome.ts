import type { MaybeRefOrGetter } from "vue";

export type AppTopBarTitleTool = "filter" | "sort" | "view" | "new-project";

export type AppTopBar =
  | {
      kind: "title";
      label: string;
      count?: number;
      tools: AppTopBarTitleTool[];
    }
  | {
      kind: "hidden";
    };

export function useAppChrome() {
  const topBar = useState<AppTopBar | null>("app-top-bar", () => null);
  const ownerId = useState<string | null>("app-top-bar-owner", () => null);
  const newProjectOpen = useState("app-new-project-open", () => false);

  function openNewProject(): void {
    newProjectOpen.value = true;
  }

  return { topBar, ownerId, newProjectOpen, openNewProject };
}

export function usePageTopBar(source: MaybeRefOrGetter<AppTopBar>): void {
  const { topBar, ownerId } = useAppChrome();
  const id = useId();

  watch(
    () => toValue(source),
    (value) => {
      ownerId.value = id;
      topBar.value = value;
    },
    { immediate: true },
  );

  onScopeDispose(() => {
    if (ownerId.value !== id) {
      return;
    }

    topBar.value = null;
    ownerId.value = null;
  });
}
