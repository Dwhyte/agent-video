import { describe, expect, it, vi } from 'vitest'
import { chooseDirectory, folderNameFromFiles, mediaKindForName, summarizeFolder, summaryFromSources } from './folderMedia'

describe('folder media', () => {
  it('calls the browser directory picker with window as its receiver', async () => {
    const directory = { name: 'Spring launch', kind: 'directory' }
    const showDirectoryPicker = vi.fn(async function (this: unknown) {
      expect(this).toBe(window)
      return directory
    })
    vi.stubGlobal('window', { showDirectoryPicker })
    try {
      await expect(chooseDirectory()).resolves.toBe(directory)
      expect(showDirectoryPicker).toHaveBeenCalledWith({ mode: 'read' })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('classifies video, image, and audio names', () => {
    expect(mediaKindForName('clip.MP4')).toBe('video')
    expect(mediaKindForName('still.heic')).toBe('image')
    expect(mediaKindForName('voice.aiff')).toBe('audio')
    expect(mediaKindForName('notes.txt')).toBeNull()
  })

  it('counts only media files and keeps their bytes', () => {
    const video = new File(['12345'], 'a.mp4', { type: 'video/mp4' })
    const image = new File(['ab'], 'b.png', { type: 'image/png' })
    const notes = new File(['nope'], 'notes.txt', { type: 'text/plain' })
    const summary = summarizeFolder('Spring launch', [video, image, notes])

    expect(summary.videos).toBe(1)
    expect(summary.images).toBe(1)
    expect(summary.audio).toBe(0)
    expect(summary.files).toHaveLength(2)
    expect(summary.bytes).toBe(7)
  })

  it('reads a folder name from the first relative path', () => {
    const file = new File(['x'], 'clip.mp4')
    Object.defineProperty(file, 'webkitRelativePath', { value: 'Spring launch/clip.mp4' })

    expect(folderNameFromFiles([file])).toBe('Spring launch')
  })

  it('summarizes sources without reading them', () => {
    const summary = summaryFromSources('Spring launch', [
      { name: 'a.mp4', kind: 'video', read: async () => new File([], 'a.mp4') },
      { name: 'b.jpg', kind: 'image', read: async () => new File([], 'b.jpg') },
    ])

    expect(summary.files).toHaveLength(0)
    expect(summary.videos).toBe(1)
    expect(summary.images).toBe(1)
    expect(summary.bytes).toBe(0)
  })
})
