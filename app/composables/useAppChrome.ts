import type { MaybeRefOrGetter } from "vue";

export type AppTopBar =
  | {
      /** Home: wordmark, search, New reel, then account, uploads, bell and help. */
      kind: "home";
    }
  | {
      kind: "settings";
      section: "Account" | "Preferences" | "Connections";
      email: string;
    }
  | {
      kind: "hidden";
    }
  | {
      /** The reel player draws its own bar. */
      kind: "player";
    };

/** Files picked from the phone's create overlay, handed to New reel when it opens. */
export type PendingPick = { kind: "files" | "folder"; files: File[] };

export function useAppChrome() {
  const topBar = useState<AppTopBar | null>("app-top-bar", () => null);
  const ownerId = useState<string | null>("app-top-bar-owner", () => null);
  const newProjectOpen = useState("app-new-project-open", () => false);
  const needsYouOpen = useState("app-needs-you-open", () => false);
  /** Phone chrome: the side menu, the create overlay and home search. */
  const menuOpen = useState("app-menu-open", () => false);
  const createOpen = useState("app-create-open", () => false);
  const searchOpen = useState("app-search-open", () => false);
  const pendingPick = useState<PendingPick | null>("app-pending-pick", () => null);
  const projectQuery = useState("app-project-query", () => "");

  function openNewProject(): void {
    newProjectOpen.value = true;
  }

  function openNewProjectWith(pick: PendingPick): void {
    pendingPick.value = pick;
    createOpen.value = false;
    newProjectOpen.value = true;
  }

  function takePendingPick(): PendingPick | null {
    const pick = pendingPick.value;
    pendingPick.value = null;
    return pick;
  }

  return {
    topBar,
    ownerId,
    newProjectOpen,
    needsYouOpen,
    menuOpen,
    createOpen,
    searchOpen,
    openNewProjectWith,
    takePendingPick,
    projectQuery,
    openNewProject,
  };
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
