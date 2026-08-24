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
    key: "assets",
    label: "Assets",
    icon: "lucide:images",
    to: "/assets",
  },
];

export const appSideNavGroups: readonly AppSideNavGroup[] = [
  {
    items: [
      {
        key: "home",
        label: "Home",
        icon: "streamline-plump:home-1-remix",
        to: "/",
      },
      {
        key: "projects",
        label: "Projects",
        icon: "lucide:folder",
        to: "/projects",
      },
    ],
  },
  {
    label: "Workspace",
    items: [
      {
        key: "queue",
        label: "Reels",
        icon: "lucide:clapperboard",
        to: "/queue",
      },
      {
        key: "assets",
        label: "Assets",
        icon: "lucide:images",
        to: "/assets",
      },
      {
        key: "discover",
        label: "Discovery",
        icon: "lucide:compass",
        to: "/discover",
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        key: "settings",
        label: "Settings",
        icon: "lucide:settings",
        to: "/settings",
      },
    ],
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

  return items;
}

export const appSideNavItems: AppSideNavItem[] = allSideNavItems();

export function resolveAppSideNavKey(path: string): string | null {
  const current = path.replace(/\/+$/, "") || "/";

  let bestKey: string | null = null;
  let bestLength = -1;

  for (const item of appSideNavItems) {
    const target = item.to.replace(/\/+$/, "") || "/";

    if (
      (current === target || current.startsWith(`${target}/`)) &&
      item.to.length > bestLength
    ) {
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
