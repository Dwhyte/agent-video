import { z } from 'zod'

export const presignFileInputSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(255),
  size: z.number().int().positive().max(500 * 1024 * 1024),
})

export const createPresignedUrlsInputSchema = z.object({
  files: z.array(presignFileInputSchema).min(1).max(20),
})

export const createReelSourceInputSchema = z.object({
  storageKey: z.string().min(1),
  originalFilename: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(255),
  sizeBytes: z.number().int().positive().max(500 * 1024 * 1024),
  durationSeconds: z.number().min(0).nullable().optional(),
})

export const createReelInputSchema = z.object({
  sources: z.array(createReelSourceInputSchema).min(1).max(20),
  projectId: z.string().min(1),
  name: z.string().max(255).nullable().optional(),
  prompt: z.string().max(5000).nullable().optional(),
  autoRun: z.boolean().optional(),
})

export const reelIdInputSchema = z.object({
  reelId: z.string().min(1),
})

export const listReelsInputSchema = z.object({
  projectId: z.string().min(1).optional(),
})

export const pinActionTagSchema = z.enum([
  'trim',
  'retime_speed',
  'caption_edit',
  'transition_swap',
  'add_broll',
  'remove_broll',
])

export const createPinInputSchema = z.object({
  reelId: z.string().min(1),
  versionId: z.string().min(1),
  timestampStart: z.number().min(0),
  timestampEnd: z.number().min(0).nullable().optional(),
  actionTag: pinActionTagSchema,
  note: z.string().max(2000).nullable().optional(),
})

export const createAssetInputSchema = z.object({
  storageKey: z.string().min(1),
  sourceReelId: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  caption: z.string().max(2000).nullable().optional(),
})

export const setAssetExcludedInputSchema = z.object({
  assetId: z.string().min(1),
  excludedFromBank: z.boolean(),
})
