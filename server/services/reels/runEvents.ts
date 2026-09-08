import type {
  Run,
  RunEvent,
  RunEventAuthor,
  RunEventKind,
  SourceClip,
  SourceClipIngestState,
  Version,
} from '@prisma/client'

import {
  broadcastRunEventRecorded,
  broadcastSourceClipUpdated,
  type RunEventRecordedPayload,
} from '../../lib/broadcast'
import { prisma } from '../../lib/prisma'
import { sizeBytesToNumber } from '../../lib/sizeBytes'
import { resolveMediaReadUrl } from '../uploads/mediaUploadService'
import { buildSourceClipUpdatedPayload } from './sourceClipBroadcast'

export type RailEntry = {
  id: string
  kind: 'beat' | 'chat'
  runId?: string
  role?: string
  body: string
  why: string | null
  author: string
  pending: boolean
  clipId: string | null
  versionId: string | null
  occurredAt: string
}

function runEventToPayload(event: RunEvent): RunEventRecordedPayload {
  return {
    reelId: event.reelId,
    runId: event.runId,
    eventId: event.id,
    kind: event.kind,
    body: event.body,
    why: event.why,
    author: event.author,
    pending: event.pending,
    clipId: event.sourceClipId,
    versionId: event.versionId,
    occurredAt: event.occurredAt.toISOString(),
  }
}

async function broadcastClip(userId: string, clip: SourceClip): Promise<void> {
  await broadcastSourceClipUpdated(
    userId,
    clip.reelId,
    await buildSourceClipUpdatedPayload(clip),
  )
}

export async function recordRunEvent(input: {
  run: Run
  userId: string
  kind: RunEventKind
  body: string
  why?: string | null
  author?: RunEventAuthor
  sourceClipId?: string | null
  versionId?: string | null
  pending?: boolean
}): Promise<RunEvent> {
  const pending = input.pending ?? false

  const event = await prisma.$transaction(async (tx) => {
    if (pending) {
      await tx.runEvent.updateMany({
        where: { reelId: input.run.reelId, pending: true },
        data: { pending: false },
      })
    }

    return tx.runEvent.create({
      data: {
        runId: input.run.id,
        reelId: input.run.reelId,
        sourceClipId: input.sourceClipId ?? null,
        versionId: input.versionId ?? null,
        kind: input.kind,
        body: input.body,
        why: input.why ?? null,
        author: input.author ?? 'agent',
        pending,
        occurredAt: new Date(),
      },
    })
  })

  await broadcastRunEventRecorded(input.userId, input.run.reelId, runEventToPayload(event))

  return event
}

export async function clipsReceived(
  run: Run,
  userId: string,
  clipCount: number,
): Promise<RunEvent> {
  return recordRunEvent({
    run,
    userId,
    kind: 'clips_received',
    body: `Got your ${clipCount} clip${clipCount === 1 ? '' : 's'}`,
    pending: true,
  })
}

export async function clipRead(input: {
  run: Run
  userId: string
  clip: SourceClip
  body: string
  why?: string | null
  pending?: boolean
}): Promise<RunEvent> {
  return recordRunEvent({
    run: input.run,
    userId: input.userId,
    kind: 'clip_read',
    body: input.body,
    why: input.why ?? null,
    sourceClipId: input.clip.id,
    pending: input.pending ?? false,
  })
}

export async function allRead(
  run: Run,
  userId: string,
  clipCount: number,
): Promise<RunEvent> {
  return recordRunEvent({
    run,
    userId,
    kind: 'all_read',
    body: `All ${clipCount} read`,
    pending: true,
  })
}

export async function versionCut(input: {
  run: Run
  userId: string
  version: Version
  body: string
  why?: string | null
}): Promise<RunEvent> {
  return recordRunEvent({
    run: input.run,
    userId: input.userId,
    kind: 'version_cut',
    body: input.body,
    why: input.why ?? null,
    versionId: input.version.id,
    pending: false,
  })
}

export async function backfillClipReason(
  eventId: string,
  why: string,
  userId: string,
): Promise<RunEvent> {
  const event = await prisma.runEvent.update({
    where: { id: eventId },
    data: { why },
  })

  await broadcastRunEventRecorded(userId, event.reelId, runEventToPayload(event))

  return event
}

export async function settlePending(reelId: string): Promise<void> {
  await prisma.runEvent.updateMany({
    where: { reelId, pending: true },
    data: { pending: false },
  })
}

export async function transitionClip(input: {
  clip: SourceClip
  userId: string
  state: SourceClipIngestState
  error?: string | null
  bytesReceived?: bigint
}): Promise<SourceClip> {
  const data: {
    ingestState: SourceClipIngestState
    ingestError: string | null
    readAt?: Date
    bytesReceived?: bigint
  } = {
    ingestState: input.state,
    ingestError: input.state === 'failed' ? (input.error ?? 'Could not read this one.') : null,
  }

  if (input.state === 'read') {
    data.readAt = new Date()
  }

  if (input.bytesReceived !== undefined) {
    data.bytesReceived = input.bytesReceived
  }

  const updated = await prisma.sourceClip.update({
    where: { id: input.clip.id },
    data,
  })

  await broadcastClip(input.userId, updated)

  return updated
}

export async function loadRail(reelId: string): Promise<RailEntry[]> {
  const [events, conversation] = await Promise.all([
    prisma.runEvent.findMany({
      where: { reelId },
      orderBy: { occurredAt: 'asc' },
    }),
    prisma.conversation.findFirst({
      where: { reelId },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    }),
  ])

  const beats: RailEntry[] = events.map((event) => ({
    id: event.id,
    kind: 'beat',
    runId: event.runId,
    body: event.body,
    why: event.why,
    author: event.author,
    pending: event.pending,
    clipId: event.sourceClipId,
    versionId: event.versionId,
    occurredAt: event.occurredAt.toISOString(),
  }))

  const chat: RailEntry[] =
    conversation?.messages.map((message) => ({
      id: message.id,
      kind: 'chat' as const,
      role: message.role,
      body: message.content,
      why: null,
      author: message.role === 'user' ? 'user' : 'agent',
      pending: false,
      clipId: null,
      versionId: null,
      occurredAt: message.createdAt.toISOString(),
    })) ?? []

  return [...beats, ...chat].sort(
    (left, right) =>
      new Date(left.occurredAt).getTime() - new Date(right.occurredAt).getTime(),
  )
}

export async function serializeSourceClipForDetail(clip: SourceClip) {
  const previewUrl = await resolveMediaReadUrl(clip.storageKey)
  const posterUrl = clip.posterKey
    ? await resolveMediaReadUrl(clip.posterKey)
    : null

  return {
    id: clip.id,
    originalFilename: clip.originalFilename,
    mimeType: clip.mimeType,
    kind: clip.kind,
    durationSeconds: clip.durationSeconds,
    sizeBytes: sizeBytesToNumber(clip.sizeBytes),
    sort: clip.sort,
    previewUrl,
    transcript: clip.transcript,
    ingestState: clip.ingestState,
    posterUrl,
    bytesReceived: sizeBytesToNumber(clip.bytesReceived),
    error: clip.ingestError,
  }
}

export function countPendingSources(
  clips: Array<{ ingestState: SourceClipIngestState }>,
): number {
  const pendingStates: SourceClipIngestState[] = [
    'queued',
    'uploading',
    'stored',
    'reading',
  ]

  return clips.filter((clip) => pendingStates.includes(clip.ingestState)).length
}
