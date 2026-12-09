import type { Ref } from "vue";

/**
 * A sideways-scrolling row that fades at whichever edge has more to see: the right edge until
 * you reach the end, the left once you've scrolled. Returns the mask style to bind on the row.
 */
export function useScrollFade(el: Ref<HTMLElement | null>, sizes: { start?: number; end?: number } = {}) {
  const start = ref(false);
  const end = ref(false);

  function sync(): void {
    const node = el.value;

    if (!node) {
      return;
    }

    start.value = node.scrollLeft > 2;
    end.value = node.scrollLeft + node.clientWidth < node.scrollWidth - 2;
  }

  let observer: ResizeObserver | null = null;

  watch(
    el,
    (node, _old, onCleanup) => {
      if (!node) {
        return;
      }

      node.addEventListener("scroll", sync, { passive: true });
      observer = new ResizeObserver(sync);
      observer.observe(node);

      for (const child of Array.from(node.children)) {
        observer.observe(child);
      }

      sync();
      onCleanup(() => {
        node.removeEventListener("scroll", sync);
        observer?.disconnect();
        observer = null;
      });
    },
    { immediate: true, flush: "post" },
  );

  const style = computed(() => {
    const from = start.value ? `${sizes.start ?? 24}px` : "0px";
    const to = end.value ? `${sizes.end ?? 36}px` : "0px";
    const mask = `linear-gradient(to right, transparent, #000 ${from}, #000 calc(100% - ${to}), transparent)`;
    return { maskImage: mask, WebkitMaskImage: mask };
  });

  return { start, end, style, sync };
}
