export type AppNavAction = "open-menu" | null;

export type AppNavItem = {
  key: string;
  label: string;
  icon: string;
  to?: string;
  action?: AppNavAction;
};

export type AppSideNavAction = string;

export type AppSideNavItem = {
  key: string;
  label: string;
  to?: string;
  icon: string;
  action?: AppSideNavAction;
};

export const appNavItems: AppNavItem[] = [
  {
    key: "queue",
    label: "Queue",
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
    key: "settings",
    label: "Settings",
    icon: "lucide:settings",
    to: "/settings",
  },
  { key: "menu", label: "Menu", icon: "codex:menu", action: "open-menu" },
];

export const appSideNavItems: AppSideNavItem[] = [
  {
    key: "queue",
    label: "Queue",
    to: "/queue",
    icon: "lucide:clapperboard",
  },
  {
    key: "assets",
    label: "Assets",
    to: "/assets",
    icon: "lucide:images",
  },
  {
    key: "dummy",
    label: "Dummy",
    to: "/dummy",
    icon: "carbon:skill-level",
  },
];

export function resolveAppSideNavKey(path: string): string | null {
  const current = path.replace(/\/+$/, "") || "/";
  const match = appSideNavItems.find(
    (item) =>
      item.to && (current === item.to || current.startsWith(`${item.to}/`)),
  );
  return match?.key ?? null;
}
