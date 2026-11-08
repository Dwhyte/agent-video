import { useQuery } from "@pinia/colada";

export const ACCOUNT_KEYS = { summary: ["account", "summary"] as const };

export function useAccountSummary() {
  const { $trpc } = useNuxtApp();

  return useQuery({
    key: ACCOUNT_KEYS.summary,
    query: () => $trpc.account.summary.query(),
  });
}
