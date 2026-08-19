import type { PinActionTag } from '@prisma/client'

export type UploadSlot = {
  method: 'PUT' | 'POST'
  url: string
  headers: Record<string, string>
  storageKey: string
  originalFilename: string
  mimeType: string
  sizeBytes: number
}

export async function uploadFile(slot: UploadSlot, file: File): Promise<void> {
  if (slot.method === 'PUT') {
    const response = await fetch(slot.url, {
      method: 'PUT',
      headers: slot.headers,
      body: file,
    })

    if (!response.ok) {
      throw new Error('Upload failed.')
    }

    return
  }

  const base64 = await fileToBase64(file)
  const response = await fetch(slot.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storageKey: slot.storageKey,
      base64,
    }),
  })

  if (!response.ok) {
    throw new Error('Upload failed.')
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result

      if (typeof result !== 'string') {
        reject(new Error('Could not read file.'))
        return
      }

      const base64 = result.split(',')[1]

      if (!base64) {
        reject(new Error('Could not encode file.'))
        return
      }

      resolve(base64)
    }
    reader.onerror = () => reject(new Error('Could not read file.'))
    reader.readAsDataURL(file)
  })
}

export const PIN_ACTION_OPTIONS: Array<{ value: PinActionTag; label: string }> = [
  { value: 'trim', label: 'Trim' },
  { value: 'retime_speed', label: 'Retime / Speed' },
  { value: 'caption_edit', label: 'Caption Edit' },
  { value: 'transition_swap', label: 'Transition Swap' },
  { value: 'add_broll', label: 'Add B-roll' },
  { value: 'remove_broll', label: 'Remove B-roll' },
]

export function formatTimestamp(seconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(wholeSeconds / 60)
  const remainingSeconds = wholeSeconds % 60

  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}
