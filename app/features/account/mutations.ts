import { useMutation, useQueryCache } from "@pinia/colada";
import { ACCOUNT_KEYS } from "~/features/account/queries";
import { useLogout } from "~/features/auth/mutations";
import { USER_KEYS } from "~/features/auth/queries";

export function useUpdateAccountName() {
  const { $trpc } = useNuxtApp();
  const cache = useQueryCache();

  return useMutation({
    mutation: (name: string) => $trpc.account.updateName.mutate({ name }),
    onSuccess: () => {
      void cache.invalidateQueries({ key: USER_KEYS.me() });
    },
  });
}

export function useDeleteAccount() {
  const { $trpc } = useNuxtApp();
  const { mutateAsync: logout } = useLogout();

  return useMutation({
    mutation: async () => {
      await $trpc.account.deleteAccount.mutate();
      await logout();
    },
  });
}
