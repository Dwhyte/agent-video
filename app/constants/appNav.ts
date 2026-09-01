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

export const appSideNavGroups: readonly AppSideNavGroup[] = [
  {
    label: "Just me",
    items: [
      {
        key: "library",
        label: "Library",
        icon: "solar:video-library-line-duotone",
        to: "/",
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

export function resolveAppSideNavKey(path: string): string | null {
  const current = path.replace(/\/+$/, "") || "/";

  let bestKey: string | null = null;
  let bestLength = -1;

  for (const item of appSideNavItems) {
    if (isAppNavPathActive(current, item.to) && item.to.length > bestLength) {
      bestKey = item.key;
      bestLength = item.to.length;
    }
  }

  return bestKey;
}

export function isAppNavPathActive(currentPath: string, to: string): boolean {
  const current = currentPath.replace(/\/+$/, "") || "/";
  const target = to.replace(/\/+$/, "") || "/";

  if (target === "/") {
    return current === "/";
  }

  return current === target || current.startsWith(`${target}/`);
}
