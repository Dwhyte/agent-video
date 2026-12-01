import { MAX_UPLOAD_FILES, isUploadSizeAllowed } from '../../shared/uploadLimits'

const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  '.git',
  'vendor',
  'dist',
  '.next',
  '.turbo',
  '.cache',
])

const VIDEO_EXTENSIONS = new Set(['mov', 'mp4', 'm4v', 'webm', 'mkv', 'avi'])
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif'])
const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'aac', 'm4a', 'flac', 'ogg', 'aiff', 'aif', 'opus'])

export type MediaKind = 'video' | 'image' | 'audio'

export type MediaSource = {
  name: string
  kind: MediaKind
  read: () => Promise<File>
}

export type FolderMediaSummary = {
  name: string
  files: File[]
  sources: MediaSource[]
  videos: number
  images: number
  audio: number
  bytes: number
}

type ListMediaOptions = {
  limit: number
  isCancelled?: () => boolean
  onCount?: (count: number) => void
}

type ReadableFileHandle = {
  name: string
  kind: 'file'
  getFile: () => Promise<File>
}

type ReadableDirectoryHandle = {
  name: string
  kind: 'directory'
  values: () => AsyncIterable<ReadableFileHandle | ReadableDirectoryHandle>
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<ReadableDirectoryHandle>
}

export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unitIndex = 0

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }

  const rounded = unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)

  return `${rounded} ${units[unitIndex]}`
}

export function canUseDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
}

export async function chooseDirectory(): Promise<ReadableDirectoryHandle> {
  const browser = window as DirectoryPickerWindow

  if (!browser.showDirectoryPicker) {
    throw new Error('Directory picker is unavailable.')
  }

  return browser.showDirectoryPicker({ mode: 'read' })
}

export async function listMediaSources(
  directory: ReadableDirectoryHandle,
  options: ListMediaOptions,
): Promise<{ sources: MediaSource[]; truncated: boolean }> {
  const sources: MediaSource[] = []
  const truncated = await collectHandles(directory, sources, options)

  return { sources, truncated }
}

export function summaryFromSources(name: string, sources: MediaSource[]): FolderMediaSummary {
  let videos = 0
  let images = 0
  let audio = 0

  for (const source of sources) {
    if (source.kind === 'video') {
      videos += 1
    } else if (source.kind === 'image') {
      images += 1
    } else {
      audio += 1
    }
  }

  return { name, files: [], sources, videos, images, audio, bytes: 0 }
}

export function mediaKindForName(fileName: string): MediaKind | null {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? ''

  if (VIDEO_EXTENSIONS.has(extension)) {
    return 'video'
  }

  if (IMAGE_EXTENSIONS.has(extension)) {
    return 'image'
  }

  if (AUDIO_EXTENSIONS.has(extension)) {
    return 'audio'
  }

  return null
}

export function mediaKind(file: File): MediaKind | null {
  const mimeType = file.type.toLowerCase()

  if (mimeType.startsWith('video/')) {
    return 'video'
  }

  if (mimeType.startsWith('image/')) {
    return 'image'
  }

  if (mimeType.startsWith('audio/')) {
    return 'audio'
  }

  return mediaKindForName(file.name)
}

export function summarizeFolder(name: string, incoming: File[]): FolderMediaSummary {
  const files: File[] = []
  let videos = 0
  let images = 0
  let audio = 0
  let bytes = 0

  for (const file of incoming) {
    const kind = mediaKind(file)

    if (kind === null || !isUploadSizeAllowed(file.size)) {
      continue
    }

    files.push(file)
    bytes += file.size

    if (kind === 'video') {
      videos += 1
    } else if (kind === 'image') {
      images += 1
    } else {
      audio += 1
    }
  }

  return { name, files, sources: [], videos, images, audio, bytes }
}

export function folderNameFromFiles(files: File[]): string {
  const relativePath = files[0]?.webkitRelativePath ?? ''
  const slashIndex = relativePath.indexOf('/')

  if (slashIndex > 0) {
    return relativePath.slice(0, slashIndex)
  }

  return 'Folder'
}

export async function folderFromDataTransfer(dataTransfer: DataTransfer): Promise<FolderMediaSummary | null> {
  const directories: FileSystemDirectoryEntry[] = []

  for (const item of Array.from(dataTransfer.items)) {
    const entry = item.webkitGetAsEntry?.()

    if (entry?.isDirectory) {
      directories.push(entry as FileSystemDirectoryEntry)
    }
  }

  if (directories.length !== 1) {
    return null
  }

  const directory = directories[0]

  if (!directory) {
    return null
  }

  const sources: MediaSource[] = []
  await collectEntries(directory, sources, { limit: MAX_UPLOAD_FILES })

  return summaryFromSources(directory.name, sources)
}

export function dataTransferDirectoryCount(dataTransfer: DataTransfer): number {
  let count = 0

  for (const item of Array.from(dataTransfer.items)) {
    const entry = item.webkitGetAsEntry?.()

    if (entry?.isDirectory) {
      count += 1
    }
  }

  return count
}

async function collectHandles(
  directory: ReadableDirectoryHandle,
  sources: MediaSource[],
  options: ListMediaOptions,
): Promise<boolean> {
  for await (const handle of directory.values()) {
    if (options.isCancelled?.()) {
      return false
    }

    if (handle.kind === 'directory') {
      if (SKIPPED_DIRECTORIES.has(handle.name) || handle.name.startsWith('.')) {
        continue
      }

      const truncated = await collectHandles(handle, sources, options)

      if (truncated || options.isCancelled?.()) {
        return truncated
      }

      continue
    }

    const kind = handle.name.startsWith('.') ? null : mediaKindForName(handle.name)

    if (kind === null) {
      continue
    }

    if (sources.length >= options.limit) {
      return true
    }

    sources.push(cachedSource(handle.name, kind, () => handle.getFile()))
    options.onCount?.(sources.length)
  }

  return false
}

async function collectEntries(
  directory: FileSystemDirectoryEntry,
  sources: MediaSource[],
  options: ListMediaOptions,
): Promise<boolean> {
  const entries = await readDirectoryEntries(directory)

  for (const entry of entries) {
    if (options.isCancelled?.()) {
      return false
    }

    if (entry.isDirectory) {
      if (SKIPPED_DIRECTORIES.has(entry.name) || entry.name.startsWith('.')) {
        continue
      }

      const truncated = await collectEntries(entry as FileSystemDirectoryEntry, sources, options)

      if (truncated || options.isCancelled?.()) {
        return truncated
      }

      continue
    }

    const kind = !entry.isFile || entry.name.startsWith('.') ? null : mediaKindForName(entry.name)

    if (kind === null) {
      continue
    }

    if (sources.length >= options.limit) {
      return true
    }

    const fileEntry = entry as FileSystemFileEntry
    sources.push(cachedSource(fileEntry.name, kind, () => fileFromEntry(fileEntry)))
    options.onCount?.(sources.length)
  }

  return false
}

function cachedSource(name: string, kind: MediaKind, read: () => Promise<File>): MediaSource {
  let pending: Promise<File> | null = null

  return {
    name,
    kind,
    read: () => {
      pending ??= read().catch((error: unknown) => {
        pending = null
        throw error
      })

      return pending
    },
  }
}

function readDirectoryEntries(directory: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = directory.createReader()

  return new Promise((resolve, reject) => {
    const entries: FileSystemEntry[] = []

    const readBatch = (): void => {
      reader.readEntries((batch) => {
        if (batch.length === 0) {
          resolve(entries)
          return
        }

        entries.push(...batch)
        readBatch()
      }, reject)
    }

    readBatch()
  })
}

function fileFromEntry(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => {
    entry.file(resolve, reject)
  })
}
