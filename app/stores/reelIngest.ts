import { defineStore } from 'pinia'

import {
  clipDisplayName,
  isPendingIngestState,
  isReadIngestState,
  stageFromRunPhase,
} from '~/lib/ingest-labels'
import type { PendingReelFile } from '~/lib/reelUpload'
import type {
  IngestStage,
  ReelRunBroadcastPayload,
  ReelRunEvent,
  ReelSourceClip,
  RunEventRecordedPayload,
  SourceClipIngestState,
  SourceClipUpdatedPayload,
} from '~/types/reel'

export type IngestClipCard = {
  id: string
  sort: number
  name: string
  originalFilename: string
  mimeType: string
  kind: string
  ingestState: SourceClipIngestState
  posterUrl: string | null
  previewUrl: string | null
  durationSeconds: number | null
  transcript: string | null
  bytesReceived: number
  sizeBytes: number
  error: string | null
  optimistic: boolean
}

export type ReelDetailHydration = {
  id: string
  name: string | null
  status: string
  sourceClips: ReelSourceClip[]
  pendingSources?: number
  runEvents?: ReelRunEvent[]
  latestRun?: {
    id: string
    status: string
    kind: string
    headline: string | null
    phase?: string | null
  } | null
}

function cardFromSourceClip(
  clip: ReelSourceClip,
  previewUrl: string | null = null,
): IngestClipCard {
  return {
    id: clip.id,
    sort: clip.sort,
    name: clipDisplayName(clip.originalFilename),
    originalFilename: clip.originalFilename,
    mimeType: clip.mimeType,
    kind: clip.kind,
    ingestState: clip.ingestState ?? 'queued',
    posterUrl: clip.posterUrl ?? null,
    previewUrl: previewUrl ?? clip.previewUrl,
    durationSeconds: clip.durationSeconds,
    transcript: clip.transcript ?? null,
    bytesReceived: clip.bytesReceived ?? 0,
    sizeBytes: clip.sizeBytes,
    error: clip.error ?? null,
    optimistic: false,
  }
}

function cardFromBroadcast(payload: SourceClipUpdatedPayload): IngestClipCard {
  return {
    id: payload.clipId,
    sort: payload.sort,
    name: payload.name,
    originalFilename: payload.name,
    mimeType: 'video/mp4',
    kind: 'talking_head',
    ingestState: payload.ingestState as SourceClipIngestState,
    posterUrl: payload.posterUrl,
    previewUrl: payload.posterUrl,
    durationSeconds: payload.durationSeconds,
    transcript: payload.transcript,
    bytesReceived: payload.bytesReceived,
    sizeBytes: payload.sizeBytes,
    error: payload.error,
    optimistic: false,
  }
}

function eventFromPayload(payload: RunEventRecordedPayload): ReelRunEvent {
  return {
    id: payload.eventId,
    runId: payload.runId,
    kind: payload.kind,
    body: payload.body,
    why: payload.why,
    author: payload.author,
    pending: payload.pending,
    clipId: payload.clipId,
    versionId: payload.versionId,
    occurredAt: payload.occurredAt,
  }
}

function mergeClip(
  existing: IngestClipCard | undefined,
  incoming: IngestClipCard,
): IngestClipCard {
  if (!existing) {
    return incoming
  }

  return {
    ...existing,
    ...incoming,
    previewUrl: incoming.posterUrl ?? incoming.previewUrl ?? existing.previewUrl,
    optimistic:
      existing.optimistic && incoming.id.startsWith('optimistic-')
        ? true
        : incoming.optimistic,
  }
}

export const useReelIngestStore = defineStore('reelIngest', () => {
  const activeReelId = ref<string | null>(null)
  const clips = ref<IngestClipCard[]>([])
  const events = ref<ReelRunEvent[]>([])
  const stage = ref<IngestStage>('idle')
  const createError = ref<string | null>(null)

  const sortedClips = computed(() =>
    [...clips.value].sort((left, right) => left.sort - right.sort),
  )

  const totalCount = computed(() => sortedClips.value.length)

  const readCount = computed(
    () =>
      sortedClips.value.filter((clip) => isReadIngestState(clip.ingestState))
        .length,
  )

  const pendingCount = computed(
    () =>
      sortedClips.value.filter((clip) => isPendingIngestState(clip.ingestState))
        .length,
  )

  const hasVersionCut = computed(() =>
    events.value.some((event) => event.kind === 'version_cut'),
  )

  const showIngestStrip = computed(() => {
    if (sortedClips.value.length === 0) {
      return false
    }

    return (
      stage.value !== 'idle'
      || pendingCount.value > 0
      || !hasVersionCut.value
    )
  })

  const showCut = computed(() => hasVersionCut.value)

  function clear(reelId?: string): void {
    if (reelId !== undefined && activeReelId.value !== reelId) {
      return
    }

    activeReelId.value = null
    clips.value = []
    events.value = []
    stage.value = 'idle'
    createError.value = null
  }

  function setStage(next: IngestStage): void {
    stage.value = next
  }

  function upsertClip(incoming: IngestClipCard): void {
    const index = clips.value.findIndex(
      (clip) =>
        clip.id === incoming.id
        || (clip.sort === incoming.sort && clip.optimistic),
    )

    if (index < 0) {
      clips.value = [...clips.value, incoming]
      return
    }

    const next = [...clips.value]
    next[index] = mergeClip(next[index], incoming)
    clips.value = next
  }

  function hydrate(
    reel: ReelDetailHydration,
    previewUrls: (reelId: string, sort: number) => string | null,
  ): void {
    activeReelId.value = reel.id
    createError.value = null

    const serverCards = reel.sourceClips.map((clip) =>
      cardFromSourceClip(clip, previewUrls(reel.id, clip.sort)),
    )

    const merged = new Map<number, IngestClipCard>()

    for (const clip of clips.value.filter((entry) => entry.optimistic)) {
      merged.set(clip.sort, clip)
    }

    for (const clip of serverCards) {
      const existing = merged.get(clip.sort)
      merged.set(clip.sort, mergeClip(existing, clip))
    }

    clips.value = [...merged.values()]

    events.value = (reel.runEvents ?? [])
      .map((event) => ({ ...event }))
      .sort((left, right) => left.occurredAt.localeCompare(right.occurredAt))

    if (
      reel.status === 'ready'
      || events.value.some((event) => event.kind === 'version_cut')
    ) {
      stage.value = 'idle'
    } else if (
      (reel.pendingSources ?? 0) > 0
      || reel.status === 'uploading'
      || reel.status === 'uploaded'
    ) {
      stage.value = 'reading'
    } else if (reel.status === 'processing') {
      const runActive =
        reel.latestRun?.status === 'queued'
        || reel.latestRun?.status === 'running'

      stage.value =
        runActive && (reel.pendingSources ?? 0) === 0 ? 'deciding' : 'reading'
    } else {
      stage.value = 'idle'
    }
  }

  function seedOptimistic(input: {
    reelId: string
    files: PendingReelFile[]
    previewUrls: string[]
  }): void {
    activeReelId.value = input.reelId
    createError.value = null
    stage.value = 'reading'

    clips.value = input.files.map((file, index) => ({
      id: file.id,
      sort: index,
      name: clipDisplayName(file.file.name),
      originalFilename: file.file.name,
      mimeType: file.file.type || 'video/mp4',
      kind: file.file.type.startsWith('video/') ? 'talking_head' : 'broll',
      ingestState: 'queued',
      posterUrl: null,
      previewUrl: input.previewUrls[index] ?? file.previewUrl,
      durationSeconds: file.durationSeconds,
      transcript: null,
      bytesReceived: 0,
      sizeBytes: file.file.size,
      error: null,
      optimistic: true,
    }))
  }

  function applyClip(payload: SourceClipUpdatedPayload): void {
    if (activeReelId.value !== payload.reelId) {
      return
    }

    const incoming = cardFromBroadcast(payload)
    const existing = clips.value.find(
      (clip) => clip.id === payload.clipId || clip.sort === payload.sort,
    )

    if (existing) {
      incoming.previewUrl = payload.posterUrl ?? existing.previewUrl
      incoming.originalFilename = existing.originalFilename
      incoming.mimeType = existing.mimeType
      incoming.kind = existing.kind
      incoming.optimistic = false
    }

    upsertClip(incoming)

    if (stage.value === 'idle' && isPendingIngestState(incoming.ingestState)) {
      stage.value = 'reading'
    }
  }

  function applyEvent(payload: RunEventRecordedPayload): void {
    if (activeReelId.value !== payload.reelId) {
      return
    }

    const incoming = eventFromPayload(payload)
    const index = events.value.findIndex((event) => event.id === incoming.id)

    if (index < 0) {
      events.value = [...events.value, incoming].sort((left, right) =>
        left.occurredAt.localeCompare(right.occurredAt),
      )
      return
    }

    const next = [...events.value]
    next[index] = { ...next[index], ...incoming }
    events.value = next
  }

  function applyRun(payload: ReelRunBroadcastPayload): void {
    if (activeReelId.value !== payload.reelId) {
      return
    }

    if (payload.status === 'succeeded' || payload.status === 'failed') {
      stage.value = 'idle'
      return
    }

    if (payload.phase === 'reading') {
      stage.value = 'reading'
      return
    }

    if (stageFromRunPhase(payload.phase) === 'deciding') {
      stage.value = 'deciding'
    }
  }

  function applyUploadProgress(input: {
    reelId: string
    fileIndex: number
    percent: number
  }): void {
    if (activeReelId.value !== input.reelId) {
      return
    }

    const clip = clips.value.find((entry) => entry.sort === input.fileIndex)

    if (!clip) {
      return
    }

    const bytesReceived = Math.round((input.percent / 100) * clip.sizeBytes)

    upsertClip({
      ...clip,
      ingestState: 'uploading',
      bytesReceived,
    })
  }

  function failOptimistic(message: string): void {
    createError.value = message

    clips.value = clips.value.map((clip) => ({
      ...clip,
      ingestState: 'failed',
      error: message,
    }))

    stage.value = 'idle'
  }

  return {
    activeReelId,
    clips: sortedClips,
    events,
    stage,
    createError,
    totalCount,
    readCount,
    pendingCount,
    hasVersionCut,
    showIngestStrip,
    showCut,
    clear,
    setStage,
    hydrate,
    seedOptimistic,
    applyClip,
    applyEvent,
    applyRun,
    applyUploadProgress,
    failOptimistic,
  }
})
