import type { UploadSlot } from '~/lib/mediaUpload'

export class UploadCancelledError extends Error {
  constructor(message = 'Upload cancelled.') {
    super(message)
    this.name = 'UploadCancelledError'
  }
}

export type UploadProgressHandler = (percent: number) => void

let activeAbort: AbortController | null = null

export function cancelActiveUpload(): void {
  activeAbort?.abort()
  activeAbort = null
}

export async function uploadFileWithProgress(
  slot: UploadSlot,
  file: File,
  onProgress?: UploadProgressHandler,
): Promise<void> {
  if (slot.method === 'PUT') {
    activeAbort = new AbortController()

    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('PUT', slot.url)
      xhr.responseType = 'text'

      for (const [key, value] of Object.entries(slot.headers)) {
        xhr.setRequestHeader(key, value)
      }

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable || !onProgress) {
          return
        }

        onProgress(Math.round((event.loaded / event.total) * 100))
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve()
          return
        }

        reject(new Error('Upload failed.'))
      }

      xhr.onerror = () => reject(new Error('Upload failed.'))
      xhr.onabort = () => reject(new UploadCancelledError())

      activeAbort?.signal.addEventListener('abort', () => xhr.abort())

      xhr.send(file)
    })

    activeAbort = null
    return
  }

  const { uploadFile } = await import('~/lib/mediaUpload')
  await uploadFile(slot, file)
}
