import type { Placement } from "tippy.js";

/** Keep in sync with AppFloatingSurface `:duration` hide ms and floating-surfaces.css transform duration. */
export const FLOATING_SURFACE_HIDE_MS = 280;

export type AppFloatingLocation =
  | "top"
  | "bottom"
  | "start"
  | "end"
  | "top start"
  | "top end"
  | "bottom start"
  | "bottom end";

export type AppFloatingTrigger = "click" | "mouseenter focus";

export function mapLocationToPlacement(location: AppFloatingLocation): Placement {
  const map: Record<AppFloatingLocation, Placement> = {
    top: "top",
    bottom: "bottom",
    start: "left",
    end: "right",
    "top start": "top-start",
    "top end": "top-end",
    "bottom start": "bottom-start",
    "bottom end": "bottom-end",
  };

  return map[location] ?? "bottom-start";
}

type FloatingMenuCloser = () => void;

const floatingMenuRegistry = new Map<string, FloatingMenuCloser>();

/** Close other click-triggered menus in the same page (e.g. library filter row). */
export function closeOtherFloatingMenus(activeId: string): void {
  for (const [id, close] of floatingMenuRegistry) {
    if (id !== activeId) {
      close();
    }
  }
}

export function useFloatingMenuRegistry(
  id: string,
  open: Ref<boolean>,
  enabled: MaybeRefOrGetter<boolean> = true,
): void {
  function closeMenu(): void {
    open.value = false;
  }

  onMounted(() => {
    if (toValue(enabled)) {
      floatingMenuRegistry.set(id, closeMenu);
    }
  });

  onBeforeUnmount(() => {
    floatingMenuRegistry.delete(id);
  });

  watch(
    () => toValue(enabled),
    (isEnabled) => {
      if (isEnabled) {
        floatingMenuRegistry.set(id, closeMenu);
      } else {
        floatingMenuRegistry.delete(id);
      }
    },
  );
}

export function useFloatingEscapeKey(open: Ref<boolean>): void {
  function onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape" && open.value) {
      open.value = false;
    }
  }

  onMounted(() => {
    document.addEventListener("keydown", onKeydown);
  });

  onBeforeUnmount(() => {
    document.removeEventListener("keydown", onKeydown);
  });
}
