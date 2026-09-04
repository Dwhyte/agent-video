import { loadReelChatHistory, sendChatMessage } from '../../services/ai/chatAgent'
import { chatHistoryInputSchema, chatSendInputSchema } from '../../schemas/chat'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const chatRouter = router({
  history: protectedProcedure
    .input(chatHistoryInputSchema)
    .query(({ ctx, input }) =>
      withTrpcError(async () => loadReelChatHistory(ctx.userId, input.reelId)),
    ),
  send: protectedProcedure
    .input(chatSendInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () =>
        sendChatMessage(ctx.userId, {
          message: input.message,
          conversationId: input.conversationId,
          reelId: input.reelId,
        }),
      ),
    ),
})

export type ChatRouter = typeof chatRouter
