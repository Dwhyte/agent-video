import { useAppRealtime } from "~/composables/useAppRealtime";
import { useUploadActivitySync } from "~/composables/useUploadActivitySync";
import { useMe } from "~/features/auth/queries";
import { useReelsList } from "~/features/reels/queries";

export function useAppShell(): void {
  useMe();
  useAppRealtime();
  useReelsList();
  useUploadActivitySync();

  onMounted(() => {
    void preloadRouteComponents("/");
  });
}
