import {
  approveReel,
  createPin,
  completeSourceUpload,
  createReelFromUpload,
  failSourceUpload,
  forceDeleteReel,
  getReelForUser,
  listDeletedReelsForUser,
  listReelsForUser,
  restoreReel,
  serializeReelDetail,
  serializeReelSummaries,
  softDeleteReel,
  startFirstPass,
  submitRevisionBatch,
} from '../../services/reels/reelService'
import { startTranscribe } from '../../services/reels/transcribeReel'
import { updateCaptionPositionRevision } from '../../services/reels/addCaptionRevision'
import {
  completeUploadInputSchema,
  createPinInputSchema,
  createReelInputSchema,
  reelIdInputSchema,
  updateCaptionPositionInputSchema,
} from '../../schemas/reels'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const reelsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    withTrpcError(async () => {
      const reels = await listReelsForUser(ctx.userId)
      return serializeReelSummaries(reels)
    }),
  ),

  listDeleted: protectedProcedure.query(({ ctx }) =>
    withTrpcError(async () => {
      const reels = await listDeletedReelsForUser(ctx.userId)
      return serializeReelSummaries(reels)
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
          input.sources,
          {
            name: input.name,
            prompt: input.prompt,
            autoRun: input.autoRun,
            holdForUpload: input.holdForUpload,
          },
        )
        return { id: reel.id, status: reel.status }
      }),
    ),

  completeUpload: protectedProcedure
    .input(completeUploadInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () =>
        completeSourceUpload(ctx.userId, input.reelId, {
          startRun: input.startRun,
        }),
      ),
    ),

  failUpload: protectedProcedure
    .input(reelIdInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => failSourceUpload(ctx.userId, input.reelId)),
    ),

  startFirstPass: protectedProcedure.input(reelIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => startFirstPass(ctx.userId, input.reelId)),
  ),

  startTranscribe: protectedProcedure.input(reelIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => startTranscribe(ctx.userId, input.reelId)),
  ),

  updateCaptionPosition: protectedProcedure
    .input(updateCaptionPositionInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () =>
        updateCaptionPositionRevision(ctx.userId, {
          reelId: input.reelId,
          captionId: input.captionId,
          x: input.x,
          y: input.y,
          versionId: input.versionId,
        }),
      ),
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

  softDelete: protectedProcedure.input(reelIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => softDeleteReel(ctx.userId, input.reelId)),
  ),

  restore: protectedProcedure.input(reelIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => restoreReel(ctx.userId, input.reelId)),
  ),

  forceDelete: protectedProcedure.input(reelIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => forceDeleteReel(ctx.userId, input.reelId)),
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
