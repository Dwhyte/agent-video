import type { Prisma } from '@prisma/client'
import {
  getHouseSignatureBook,
  serializeSignatureBook,
  upsertHouseSignatureBook,
} from '../../services/signature/signatureBookService'
import { upsertHouseSignatureBookInputSchema } from '../../schemas/signatureBooks'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const signatureBooksRouter = router({
  getHouse: protectedProcedure.query(({ ctx }) =>
    withTrpcError(async () => {
      const book = await getHouseSignatureBook(ctx.userId)
      return serializeSignatureBook(book)
    }),
  ),

  upsertHouse: protectedProcedure
    .input(upsertHouseSignatureBookInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => {
        const book = await upsertHouseSignatureBook(
          ctx.userId,
          input.blocks as Prisma.InputJsonValue,
        )
        return serializeSignatureBook(book)
      }),
    ),
})

export type SignatureBooksRouter = typeof signatureBooksRouter
