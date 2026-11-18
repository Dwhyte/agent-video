import type { MaybeRefOrGetter } from "vue";

/**
 * Back follows the real history stack. A direct visit, with nothing behind it, goes to fallback.
 */
export function useHistoryBack(fallback: MaybeRefOrGetter<string>) {
  const router = useRouter();

  function goBack(): void {
    const previous = window.history.state?.back;

    if (typeof previous === "string" && previous.length > 0) {
      router.back();
      return;
    }

    void router.push(toValue(fallback));
  }

  return { goBack };
}
