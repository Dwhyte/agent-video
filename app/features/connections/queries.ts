import { useQuery } from '@pinia/colada'
export const CONNECTION_KEYS = { root: ['connections'] as const }
export function useConnections() {
  const { $trpc } = useNuxtApp()
  return useQuery({ key: CONNECTION_KEYS.root, query: async () =>
    (await $trpc.mcp.listTokens.query()).map(connection => ({
      ...connection, kind: connection.kind === 'chatgpt' ? 'codex' : connection.kind,
    })),
  })
}
