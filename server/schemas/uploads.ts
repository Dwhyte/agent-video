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

export const presignFileInputSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(255),
  size: uploadSizeSchema,
})

export const createPresignedUrlsInputSchema = z.object({
  files: z.array(presignFileInputSchema).min(1).max(20),
})

export const allocateStorageKeysInputSchema = createPresignedUrlsInputSchema

const presignableRequestSchema = z.object({
  method: z.enum(['PUT', 'POST', 'GET', 'DELETE']),
  key: z.string().min(1).max(512),
  uploadId: z.string().min(1).max(512).optional(),
  partNumber: z.number().int().min(1).max(10_000).optional(),
})

export const signUploadRequestInputSchema = z.object({
  request: presignableRequestSchema,
  contentType: z.string().min(1).max(255).optional(),
})

export const discardUploadsInputSchema = z.object({
  storageKeys: z.array(z.string().min(1).max(512)).max(20),
})
