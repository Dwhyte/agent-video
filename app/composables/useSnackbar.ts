type SnackbarColor = "success" | "error" | "info" | "warning";

const SNACKBAR_MS = 4000;

export function useSnackbar() {
  const message = useState<string>("snackbar-message", () => "");
  const color = useState<SnackbarColor>("snackbar-color", () => "info");
  const visible = useState<boolean>("snackbar-visible", () => false);
  const timer = useState<number | null>("snackbar-timer", () => null);

  function hideSnackbar(): void {
    visible.value = false;

    if (timer.value !== null && import.meta.client) {
      window.clearTimeout(timer.value);
      timer.value = null;
    }
  }

  function showSnackbar(
    text: string,
    snackColor: SnackbarColor = "info",
  ): void {
    message.value = text;
    color.value = snackColor;
    visible.value = true;

    if (!import.meta.client) {
      return;
    }

    if (timer.value !== null) {
      window.clearTimeout(timer.value);
    }

    timer.value = window.setTimeout(() => {
      visible.value = false;
      timer.value = null;
    }, SNACKBAR_MS);
  }

  return {
    message,
    color,
    visible,
    showSnackbar,
    hideSnackbar,
  }
}
