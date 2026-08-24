import { z } from 'zod'

export const discardUploadsInputSchema = z.object({
  storageKeys: z.array(z.string().min(1).max(512)).max(20),
})
