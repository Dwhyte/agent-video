import type { InjectionKey } from "vue";

export const APP_OPEN_NAV_KEY: InjectionKey<() => void> = Symbol("appOpenNav");
