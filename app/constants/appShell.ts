import type { InjectionKey } from "vue";

export const APP_OPEN_NAV_KEY: InjectionKey<() => void> = Symbol("appOpenNav");

/** Hub sidebar + editor nav — keep in sync. */
export const APP_NAV_DRAWER_WIDTH = 245;
export const APP_NAV_RAIL_WIDTH = 60;

/** Editor end drawer — keep in sync with AppChatDrawer. */
export const APP_CHAT_DRAWER_WIDTH = 450;
