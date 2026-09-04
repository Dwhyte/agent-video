import { filesize } from 'filesize'
import { formatTimestamp } from '~/lib/mediaUpload'
import {
  formatMaxUploadSizeLabel,
  isUploadSizeAllowed,
  MAX_UPLOAD_BYTES_MESSAGE,
} from '~/lib/uploadLimits'

export {
  formatMaxUploadSizeLabel,
  isUploadSizeAllowed,
  MAX_UPLOAD_BYTES_MESSAGE,
}

export const MAX_REEL_SOURCES = 20

export const REEL_UPLOAD_ACCEPT =
  'video/mp4,video/quicktime,image/jpeg,image/png,.mov,.mp4,.jpg,.jpeg,.png'

const ALLOWED_EXTENSIONS = new Set(['mov', 'mp4', 'jpg', 'jpeg', 'png'])

export type PendingReelFileStatus =
  | 'ready'
  | 'queued'
  | 'uploading'
  | 'done'
  | 'captioned'

export type PendingReelFile = {
  id: string
  file: File
  previewUrl: string
  durationSeconds: number | null
  /** false = no audio track. null = stills or the browser could not tell. */
  hasAudio: boolean | null
  status: PendingReelFileStatus
  progress: number
}

export function isAllowedReelSource(file: File): boolean {
  const type = file.type.toLowerCase()

  if (type.startsWith('video/')) {
    return true
  }

  if (type === 'image/jpeg' || type === 'image/png') {
    return true
  }

  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''

  return ALLOWED_EXTENSIONS.has(extension)
}

export function isVideoSource(file: File): boolean {
  if (file.type.startsWith('video/')) {
    return true
  }

  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''

  return extension === 'mov' || extension === 'mp4'
}

type VideoWithAudioHints = HTMLVideoElement & {
  audioTracks?: { length: number }
  mozHasAudio?: boolean
  webkitAudioDecodedByteCount?: number
}

export async function probeVideoHasAudioTrack(
  file: File,
): Promise<boolean | null> {
  if (!isVideoSource(file)) {
    return null
  }

  return new Promise((resolve) => {
    const video = document.createElement('video') as VideoWithAudioHints
    const url = URL.createObjectURL(file)
    let settled = false

    const finish = (value: boolean | null): void => {
      if (settled) {
        return
      }

      settled = true
      window.clearTimeout(timer)
      URL.revokeObjectURL(url)
      video.removeAttribute('src')
      video.load()
      resolve(value)
    }

    const timer = window.setTimeout(() => {
      finish(null)
    }, 4000)

    video.preload = 'auto'
    video.muted = true
    video.playsInline = true

    video.onloadedmetadata = () => {
      if (typeof video.mozHasAudio === 'boolean') {
        finish(video.mozHasAudio)
        return
      }

      if (video.audioTracks && typeof video.audioTracks.length === 'number') {
        finish(video.audioTracks.length > 0)
      }
    }

    video.onloadeddata = () => {
      if (settled) {
        return
      }

      // Only trust a positive signal. Zero bytes often just means "not decoded yet".
      if (
        typeof video.webkitAudioDecodedByteCount === 'number'
        && video.webkitAudioDecodedByteCount > 0
      ) {
        finish(true)
      }
    }

    video.onerror = () => {
      finish(null)
    }

    video.src = url
  })
}

export async function probeVideoDuration(file: File): Promise<number | null> {
  if (!isVideoSource(file)) {
    return null
  }

  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'

    video.onloadedmetadata = () => {
      URL.revokeObjectURL(video.src)
      resolve(Number.isFinite(video.duration) ? video.duration : null)
    }

    video.onerror = () => {
      URL.revokeObjectURL(video.src)
      resolve(null)
    }

    video.src = URL.createObjectURL(file)
  })
}

export function formatFileSize(bytes: number): string {
  return String(
    filesize(bytes, {
      base: 2,
      standard: 'jedec',
      round: 1,
    }),
  )
}

export function formatSourceMeta(file: PendingReelFile): string {
  const size = formatFileSize(file.file.size)

  if (file.durationSeconds != null) {
    return `${formatTimestamp(file.durationSeconds)} · ${size}`
  }

  return size
}

export function summarizePendingFiles(files: PendingReelFile[]): string {
  const clipCount = files.filter((entry) => isVideoSource(entry.file)).length
  const stillCount = files.length - clipCount
  const clipLabel = clipCount === 1 ? 'clip' : 'clips'
  const stillLabel = stillCount === 1 ? 'still' : 'stills'

  if (clipCount > 0 && stillCount > 0) {
    return `${clipCount} ${clipLabel} + ${stillCount} ${stillLabel} → 1 reel`
  }

  if (clipCount > 0) {
    return `${clipCount} ${clipLabel} → 1 reel`
  }

  return `${stillCount} ${stillLabel} → 1 reel`
}

export function sourceDisplayTitle(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, '').trim()

  return base || filename
}

export function sourceKindLabel(file: PendingReelFile): 'Take' | 'Still' {
  return isVideoSource(file.file) ? 'Take' : 'Still'
}

export function summarizeCaptionedSources(files: PendingReelFile[]): string {
  const count = files.length
  const label = count === 1 ? 'source' : 'sources'

  return `${count} ${label} captioned · 1 reel`
}

export async function createPendingReelFile(file: File): Promise<PendingReelFile> {
  const [durationSeconds, hasAudio] = await Promise.all([
    probeVideoDuration(file),
    probeVideoHasAudioTrack(file),
  ])

  return {
    id: crypto.randomUUID(),
    file,
    previewUrl: URL.createObjectURL(file),
    durationSeconds,
    hasAudio,
    status: 'ready',
    progress: 0,
  }
}

export function revokePendingReelFiles(files: PendingReelFile[]): void {
  for (const entry of files) {
    URL.revokeObjectURL(entry.previewUrl)
  }
}

export function markPendingReelFilesQueued(files: PendingReelFile[]): void {
  for (const entry of files) {
    entry.status = 'queued'
    entry.progress = 0
  }
}

export function patchPendingReelFile(
  files: PendingReelFile[],
  fileId: string,
  patch: Partial<Pick<PendingReelFile, 'status' | 'progress'>>,
): void {
  const entry = files.find((file) => file.id === fileId)

  if (!entry) {
    return
  }

  if (patch.status !== undefined) {
    entry.status = patch.status
  }

  if (patch.progress !== undefined) {
    entry.progress = patch.progress
  }
}
