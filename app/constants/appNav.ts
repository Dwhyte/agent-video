export type AppNavAction = "open-menu" | null;

export type AppNavItem = {
  key: string;
  label: string;
  icon: string;
  to?: string;
  action?: AppNavAction;
};

export type AppSideNavBadge = "SOON" | "BETA" | null;

export type AppSideNavItem = {
  key: string;
  label: string;
  to: string;
  icon: string;
  badge?: AppSideNavBadge;
  disabled?: boolean;
  action?: string;
  match?: readonly string[];
  children?: readonly AppSideNavItem[];
};

export type AppSideNavGroup = {
  label?: string;
  items: readonly AppSideNavItem[];
};

export const appNavItems: AppNavItem[] = [
  {
    key: "insights",
    label: "Insights",
    icon: "solar:graph-linear",
    to: "/insights",
  },
];

export const appLibraryLabel = "Library";

export const appSideNavPrimaryGroupLabel = "Just me";

export const appSideNavGroups: readonly AppSideNavGroup[] = [
  {
    label: appSideNavPrimaryGroupLabel,
    items: [
      {
        key: "library",
        label: appLibraryLabel,
        icon: "solar:library-outline",
        to: "/",
        match: ["/reels"],
      },
      {
        key: "insights",
        label: "Insights",
        icon: "solar:graph-linear",
        to: "/insights",
      },
    ],
  },
];

/** Workspace label shown in reel editor breadcrumbs (first nav group). */
export const appWorkspaceLabel = appSideNavGroups[0]?.label ?? "Just me";

export const appSideNavFooterItems: readonly AppSideNavItem[] = [
  {
    key: "deleted",
    label: "Recently deleted",
    icon: "solar:trash-bin-2-linear",
    to: "/deleted",
  },
];

function allSideNavItems(): AppSideNavItem[] {
  const items: AppSideNavItem[] = [];

  for (const group of appSideNavGroups) {
    for (const item of group.items) {
      items.push(item);

      if (item.children !== undefined) {
        items.push(...item.children);
      }
    }
  }

  items.push(...appSideNavFooterItems);

  return items;
}

export const appSideNavItems: AppSideNavItem[] = allSideNavItems();

function normalizeNavPath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

function pathMatchesPrefix(currentPath: string, prefix: string): boolean {
  const current = normalizeNavPath(currentPath);
  const target = normalizeNavPath(prefix);

  if (target === "/") {
    return current === "/";
  }

  return current === target || current.startsWith(`${target}/`);
}

function navActiveLength(currentPath: string, item: AppSideNavItem): number {
  const prefixes = [item.to, ...(item.match ?? [])];
  let best = -1;

  for (const prefix of prefixes) {
    if (!pathMatchesPrefix(currentPath, prefix)) {
      continue;
    }

    const length = normalizeNavPath(prefix).length;

    if (length > best) {
      best = length;
    }
  }

  return best;
}

export function resolveAppSideNavKey(path: string): string | null {
  const current = normalizeNavPath(path);

  let bestKey: string | null = null;
  let bestLength = -1;

  for (const item of appSideNavItems) {
    const length = navActiveLength(current, item);

    if (length > bestLength) {
      bestKey = item.key;
      bestLength = length;
    }
  }

  return bestKey;
}

export function isAppNavPathActive(
  currentPath: string,
  to: string,
  match: readonly string[] = [],
): boolean {
  const current = normalizeNavPath(currentPath);

  if (match.some((prefix) => pathMatchesPrefix(current, prefix))) {
    return true;
  }

  return pathMatchesPrefix(current, to);
}
