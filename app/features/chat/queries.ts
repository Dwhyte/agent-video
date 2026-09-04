import { defineQueryOptions, useQuery } from '@pinia/colada'

export const CHAT_KEYS = {
  root: ['chat'] as const,
  history: (reelId: string) => [...CHAT_KEYS.root, 'history', reelId] as const,
}

export const chatHistoryQuery = defineQueryOptions((reelId: string) => ({
  key: CHAT_KEYS.history(reelId),
  query: () => useNuxtApp().$trpc.chat.history.query({ reelId }),
}))

export function useChatHistory(reelId: MaybeRefOrGetter<string>) {
  return useQuery(() => chatHistoryQuery(toValue(reelId)))
}
