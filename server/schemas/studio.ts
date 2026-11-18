import { z } from 'zod'
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_BYTES_MESSAGE,
} from '../../shared/uploadLimits'

const uploadSizeSchema = z
  .number()
  .int()
  .positive()
  .max(MAX_UPLOAD_BYTES, { error: MAX_UPLOAD_BYTES_MESSAGE })

const projectSlugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens.')

const reelSlugSchema = projectSlugSchema

export const reelKeywordSchema = z.enum(['BRAINER', 'BUILD', 'PLAN', 'SALES'])

export const getProjectInputSchema = z.object({
  projectId: z.string().uuid(),
})

export const listReelsInputSchema = z.object({
  projectSlug: projectSlugSchema,
  keyword: reelKeywordSchema.optional(),
})

export const createProjectInputSchema = z.object({
  name: z.string().min(1).max(120),
  slug: projectSlugSchema.optional(),
})

export const createLibraryReelInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  brief: z.string().trim().max(4000).nullish(),
  filename: z.string().trim().min(1).max(255),
  agentConnectionId: z.string().min(1).max(64).nullish(),
})

export const createReelInputSchema = z.object({
  projectSlug: projectSlugSchema.optional(),
  name: z.string().min(1).max(200).optional(),
})

export const beginRawUploadInputSchema = z.object({
  projectSlug: projectSlugSchema,
  reelSlug: reelSlugSchema,
  filename: z.string().min(1).max(255),
  mediaType: z.string().min(1).max(255),
  sizeBytes: uploadSizeSchema,
})

export const takeIdInputSchema = z.object({
  takeId: z.string().min(1),
})

export const downloadInputSchema = takeIdInputSchema.extend({
  /** File name without extension, e.g. "Test Edits V2". The server adds the real extension. */
  name: z.string().max(200).optional(),
})

export const presignRawUploadPartInputSchema = takeIdInputSchema.extend({
  request: z.object({
    method: z.enum(['PUT', 'POST', 'GET', 'DELETE']),
    key: z.string().min(1).max(512),
    uploadId: z.string().min(1).max(512).optional(),
    partNumber: z.number().int().min(1).max(10_000).optional(),
  }),
  contentType: z.string().min(1).max(255).optional(),
})
