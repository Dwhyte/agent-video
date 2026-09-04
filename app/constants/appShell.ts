import type { InjectionKey } from "vue";

export const APP_OPEN_NAV_KEY: InjectionKey<() => void> = Symbol("appOpenNav");

/** In-page chat column — keep in sync with the reel editor grid. */
export const APP_CHAT_DRAWER_WIDTH = 450;
