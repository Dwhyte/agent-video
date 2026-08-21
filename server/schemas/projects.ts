import { z } from 'zod'

export const createProjectInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
})

export const projectIdInputSchema = z.object({
  projectId: z.string().min(1),
})

export const upsertHouseSignatureBookInputSchema = z.object({
  blocks: z.array(z.unknown()),
})
