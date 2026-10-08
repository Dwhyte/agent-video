import { MULTIPART_CHUNK_BYTES, MULTIPART_THRESHOLD_BYTES } from '../../../shared/uploadLimits'
import { ServiceError } from '../../lib/ServiceError'
import { PRESIGN_TTL_MINUTES } from './mcpIdentity'

export const RENDER_CONTENT_TYPE = 'video/mp4'

export function assertRenderFilename(filename: string): void {
  if (!/\.mp4$/i.test(filename)) {
    throw new ServiceError('BAD_USER_INPUT', 'Export the render as an .mp4 file first.')
  }
}

export function assertRenderContentType(contentType: string): void {
  if (contentType !== RENDER_CONTENT_TYPE) {
    throw new ServiceError('BAD_USER_INPUT', 'Only video/mp4 renders can be uploaded.')
  }
}

export function assertPositiveSize(sizeBytes: number): void {
  if (!Number.isInteger(sizeBytes) || sizeBytes < 1) {
    throw new ServiceError('BAD_USER_INPUT', 'File size must be positive.')
  }
}

export type RenderUploadPlan =
  | { method: 'single' }
  | { method: 'multipart'; partSizeBytes: number; partCount: number }

export function planRenderUpload(sizeBytes: number): RenderUploadPlan {
  if (sizeBytes <= MULTIPART_THRESHOLD_BYTES) {
    return { method: 'single' }
  }

  return {
    method: 'multipart',
    partSizeBytes: MULTIPART_CHUNK_BYTES,
    partCount: Math.ceil(sizeBytes / MULTIPART_CHUNK_BYTES),
  }
}

export function refuseMissingRenderObject(exists: boolean): void {
  if (!exists) {
    throw new ServiceError('FAILED_PRECONDITION', 'Uploaded file was not found in storage.')
  }
}

export function renderExpiresInMinutes(): number {
  return PRESIGN_TTL_MINUTES
}
