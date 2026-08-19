import {
  createAssetFromUpload,
  listAssetsForUser,
  serializeAsset,
  setAssetExcluded,
} from '../../services/assets/assetService'
import {
  createAssetInputSchema,
  setAssetExcludedInputSchema,
} from '../../schemas/reels'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const assetsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    withTrpcError(async () => {
      const assets = await listAssetsForUser(ctx.userId)
      return Promise.all(assets.map((asset) => serializeAsset(asset)))
    }),
  ),

  createFromUpload: protectedProcedure
    .input(createAssetInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => {
        const asset = await createAssetFromUpload(ctx.userId, input)
        return serializeAsset(asset)
      }),
    ),

  setExcluded: protectedProcedure
    .input(setAssetExcludedInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => {
        const asset = await setAssetExcluded(
          ctx.userId,
          input.assetId,
          input.excludedFromBank,
        )
        return serializeAsset(asset)
      }),
    ),
})
