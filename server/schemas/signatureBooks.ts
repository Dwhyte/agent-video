import { z } from 'zod'

export const upsertHouseSignatureBookInputSchema = z.object({
  blocks: z.array(z.unknown()),
})
