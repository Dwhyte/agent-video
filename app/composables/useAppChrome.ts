import type { MaybeRefOrGetter } from "vue";

export type AppTopBarTitleTool = "filter" | "sort" | "view" | "new-project";

export type AppProjectTabId = "all" | "needs-you" | "with-agent" | "posted";

export type AppTopBarTab = {
  id: AppProjectTabId;
  label: string;
  count: number;
};

export type AppProjectView = "grid" | "list";

export type AppProjectSort = "updated" | "name";

export type CreateMenuAction =
  | "new-project"
  | "upload-folder"
  | "add-to-project"
  | "paste-link";

export type CreateMenuItem = {
  action: CreateMenuAction;
  label: string;
  detail: string;
  icon: string;
};

export const createMenuItems: readonly CreateMenuItem[] = [
  {
    action: "new-project",
    label: "New project",
    detail: "Name it, add your video and assets",
    icon: "i-lucide-folder-plus",
  },
  {
    action: "upload-folder",
    label: "Upload a folder",
    detail: "Reel + B-roll + images + audio, grouped",
    icon: "i-lucide-folder-up",
  },
  {
    action: "add-to-project",
    label: "Add to a project",
    detail: "Drop more assets into an existing one",
    icon: "i-lucide-plus",
  },
  {
    action: "paste-link",
    label: "Paste a link",
    detail: "Drive, Dropbox, Frame.io",
    icon: "i-lucide-link",
  },
];

export type AppProjectAgent = {
  name: string;
  kind: string;
  detail: string;
};

export type AppTopBar =
  | {
      kind: "title";
      label: string;
      tabs?: AppTopBarTab[];
      tools: AppTopBarTitleTool[];
    }
  | {
      kind: "project";
      name: string;
      homeTo: string;
      agent: AppProjectAgent | null;
      emptyAgent: string;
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
      /** The review Player draws its own 40px bar and has no bottom tabs. */
      kind: "player";
    };

/** Files picked from the phone's create overlay, handed to New project when it opens. */
export type PendingPick = { kind: "files" | "folder"; files: File[] };

const PROJECT_VIEW_KEY = "evie-project-view";

export function useAppChrome() {
  const topBar = useState<AppTopBar | null>("app-top-bar", () => null);
  const ownerId = useState<string | null>("app-top-bar-owner", () => null);
  const newProjectOpen = useState("app-new-project-open", () => false);
  const startSomethingOpen = useState("app-start-something-open", () => false);
  const needsYouOpen = useState("app-needs-you-open", () => false);
  /** Phone chrome: the side menu (05), the create overlay (06) and home search. */
  const menuOpen = useState("app-menu-open", () => false);
  const createOpen = useState("app-create-open", () => false);
  const searchOpen = useState("app-search-open", () => false);
  const pendingPick = useState<PendingPick | null>("app-pending-pick", () => null);
  const activeTab = useState<AppProjectTabId>("app-project-tab", () => "all");
  const projectView = useState<AppProjectView>("app-project-view", () => "grid");
  const projectQuery = useState("app-project-query", () => "");
  const projectSort = useState<AppProjectSort>("app-project-sort", () => "updated");
  const projectSettingsRequest = useState("app-project-settings-request", () => 0);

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

  function requestProjectSettings(): void {
    projectSettingsRequest.value += 1;
  }

  function onCreateAction(action: CreateMenuAction): void {
    startSomethingOpen.value = false;

    if (action === "new-project") {
      openNewProject();
    }
  }

  function toggleProjectSort(): void {
    projectSort.value = projectSort.value === "updated" ? "name" : "updated";
  }

  function setProjectView(view: AppProjectView): void {
    projectView.value = view;

    if (import.meta.client) {
      localStorage.setItem(PROJECT_VIEW_KEY, view);
    }
  }

  function hydrateProjectView(): void {
    if (!import.meta.client) {
      return;
    }

    const stored = localStorage.getItem(PROJECT_VIEW_KEY);

    if (stored === "grid" || stored === "list") {
      projectView.value = stored;
    }
  }

  return {
    topBar,
    ownerId,
    newProjectOpen,
    startSomethingOpen,
    needsYouOpen,
    menuOpen,
    createOpen,
    searchOpen,
    openNewProjectWith,
    takePendingPick,
    activeTab,
    projectView,
    projectQuery,
    projectSort,
    projectSettingsRequest,
    toggleProjectSort,
    requestProjectSettings,
    openNewProject,
    onCreateAction,
    setProjectView,
    hydrateProjectView,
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
