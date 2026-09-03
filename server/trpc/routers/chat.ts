import { sendChatMessage } from '../../services/ai/chatAgent'
import { chatSendInputSchema } from '../../schemas/chat'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const chatRouter = router({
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
