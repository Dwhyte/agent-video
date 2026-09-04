const HIDE_AFTER_MS = 700;

export function useOverlayScrollbar() {
  const visible = ref(false);
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  function reveal(): void {
    visible.value = true;

    if (hideTimer) {
      clearTimeout(hideTimer);
    }

    hideTimer = setTimeout(() => {
      visible.value = false;
      hideTimer = null;
    }, HIDE_AFTER_MS);
  }

  onBeforeUnmount(() => {
    if (hideTimer) {
      clearTimeout(hideTimer);
    }
  });

  return {
    scrollbarActive: visible,
    revealScrollbar: reveal,
  };
}
