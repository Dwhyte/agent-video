import {
  approveReel,
  createPin,
  createReelFromUpload,
  getReelForUser,
  listReelsForUser,
  serializeReelDetail,
  serializeReelSummary,
  startFirstPass,
  submitRevisionBatch,
} from '../../services/reels/reelService'
import {
  createPinInputSchema,
  createReelInputSchema,
  listReelsInputSchema,
  reelIdInputSchema,
} from '../../schemas/reels'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const reelsRouter = router({
  list: protectedProcedure
    .input(listReelsInputSchema.optional())
    .query(({ ctx, input }) =>
      withTrpcError(async () => {
        const reels = await listReelsForUser(ctx.userId, input?.projectId)
        return Promise.all(reels.map((reel) => serializeReelSummary(reel)))
      }),
    ),

  get: protectedProcedure.input(reelIdInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () => {
      const reel = await getReelForUser(ctx.userId, input.reelId)
      return serializeReelDetail(reel)
    }),
  ),

  createFromUpload: protectedProcedure
    .input(createReelInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => {
        const reel = await createReelFromUpload(
          ctx.userId,
          input.storageKey,
          input.projectId,
          {
            name: input.name,
            prompt: input.prompt,
            autoRun: input.autoRun,
          },
        )
        return { id: reel.id, status: reel.status }
      }),
    ),

  startFirstPass: protectedProcedure.input(reelIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => startFirstPass(ctx.userId, input.reelId)),
  ),

  submitRevisionBatch: protectedProcedure
    .input(reelIdInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => submitRevisionBatch(ctx.userId, input.reelId)),
    ),

  approve: protectedProcedure.input(reelIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => {
      const reel = await approveReel(ctx.userId, input.reelId)
      return { id: reel.id, status: reel.status }
    }),
  ),
})

export const pinsRouter = router({
  create: protectedProcedure.input(createPinInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => {
      const pin = await createPin(ctx.userId, input)
      return {
        id: pin.id,
        status: pin.status,
      }
    }),
  ),
})
