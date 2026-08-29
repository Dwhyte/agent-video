/** 5 GiB — R2 single-object PUT limit; multipart for larger is out of product scope. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024

export const MULTIPART_THRESHOLD_BYTES = 100 * 1024 * 1024

/** 32 MiB parts — fewer sign+PUT pairs than Uppy’s 5 MiB default. */
export const MULTIPART_CHUNK_BYTES = 32 * 1024 * 1024

/** Concurrent UploadPart requests per file. */
export const MULTIPART_PART_CONCURRENCY = 4

export const MAX_UPLOAD_FILES = 20

export const MAX_UPLOAD_BYTES_MESSAGE = 'Each file must be 5 GB or smaller.'

export function isUploadSizeAllowed(bytes: number): boolean {
  return bytes > 0 && bytes <= MAX_UPLOAD_BYTES
}

export function formatMaxUploadSizeLabel(): string {
  return '5 GB'
}
