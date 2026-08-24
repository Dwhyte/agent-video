import {
  createUploadUrls,
  deleteUploadObjects,
} from '../../services/uploads/mediaUploadService'
import { createPresignedUrlsInputSchema } from '../../schemas/reels'
import { discardUploadsInputSchema } from '../../schemas/uploads'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const uploadsRouter = router({
  createPresignedUrls: protectedProcedure
    .input(createPresignedUrlsInputSchema)
    .mutation(({ input }) =>
      withTrpcError(async () => createUploadUrls(input.files)),
    ),

  discard: protectedProcedure
    .input(discardUploadsInputSchema)
    .mutation(({ input }) =>
      withTrpcError(async () => {
        await deleteUploadObjects(input.storageKeys)
        return { discarded: input.storageKeys.length }
      }),
    ),
})
