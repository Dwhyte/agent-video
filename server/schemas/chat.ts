import { z } from 'zod'

export const chatSendInputSchema = z.object({
  message: z.string().min(1).max(4000),
  conversationId: z.string().min(1).nullish(),
  reelId: z.string().min(1).optional(),
})

export const chatHistoryInputSchema = z.object({
  reelId: z.string().min(1),
})

export type ChatSendInput = z.infer<typeof chatSendInputSchema>
