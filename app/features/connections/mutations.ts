import { useMutation, useQueryCache } from '@pinia/colada'
import { CONNECTION_KEYS } from './queries'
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
