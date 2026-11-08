import { useMutation, useQueryCache } from '@pinia/colada'
import { ACCOUNT_KEYS } from '~/features/account/queries'
import { CONNECTION_KEYS } from './queries'

type IssueInput = {
  name: string
  kind: 'grok_bot' | 'grok' | 'claude' | 'chatgpt'
  note?: string
  replaces?: string
}

function refreshConnections(cache: ReturnType<typeof useQueryCache>): void {
  void cache.invalidateQueries({ key: CONNECTION_KEYS.root })
  void cache.invalidateQueries({ key: ACCOUNT_KEYS.summary })
}

export function useIssueConnection() {
  const { $trpc } = useNuxtApp()
  const cache = useQueryCache()
  return useMutation({
    mutation: (input: IssueInput) => $trpc.mcp.createToken.mutate(input),
    onSuccess: () => refreshConnections(cache),
  })
}

export function useUpdateConnection() {
  const { $trpc } = useNuxtApp()
  const cache = useQueryCache()
  return useMutation({
    mutation: (input: { id: string; name: string; note: string | null }) => $trpc.mcp.updateToken.mutate(input),
    onSuccess: () => refreshConnections(cache),
  })
}

export function useRevokeConnection() {
  const { $trpc } = useNuxtApp()
  const cache = useQueryCache()
  return useMutation({
    mutation: (id: string) => $trpc.mcp.revokeToken.mutate({ id }),
    onSuccess: () => refreshConnections(cache),
  })
}

export function useCreateMcpToken() {
  const { $trpc } = useNuxtApp()
  const cache = useQueryCache()
  return useMutation({
    mutation: async (_kind: string) => {
      const result = await $trpc.mcp.createToken.mutate({ name: 'Codex', kind: 'chatgpt' })
      return { config: result.instructions }
    },
    onSuccess: () => cache.invalidateQueries({ key: CONNECTION_KEYS.root }, false),
  })
}
