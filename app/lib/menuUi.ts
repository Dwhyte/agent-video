/**
 * Shared look for UDropdownMenu: 12px corners, 6px padding, a 1px ring and a soft shadow.
 * Dark uses the raised #141414 surface with a #262626 ring (the menu tokens).
 */
export const menuUi = {
  content:
    "min-w-[200px] rounded-chrome-menu bg-menu p-1.5 ring-0 shadow-[inset_0_0_0_1px_var(--av-menu-ring),var(--av-menu-shadow)]",
  viewport: "divide-y-0",
  group: "p-0",
  separator: "my-1 -mx-1.5 bg-hairline",
  item: "h-8 gap-2.5 rounded-chrome px-2 text-[13px] text-fg data-highlighted:before:bg-subtle before:rounded-chrome",
  itemLeadingIcon: "size-4 text-fg-3 group-data-highlighted:text-fg",
  itemTrailingIcon: "size-4 text-fg",
  itemDescription: "text-xs text-fg-4",
} as const;

/** Red destructive item, matching the app's danger color. */
export const menuDangerItem = "text-[#dc2626] data-highlighted:text-[#dc2626]";
