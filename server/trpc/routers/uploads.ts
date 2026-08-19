import { createUploadUrls } from '../../services/uploads/mediaUploadService'
import { createPresignedUrlsInputSchema } from '../../schemas/reels'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const uploadsRouter = router({
  createPresignedUrls: protectedProcedure
    .input(createPresignedUrlsInputSchema)
    .mutation(({ input }) =>
      withTrpcError(async () => createUploadUrls(input.files)),
    ),
})
