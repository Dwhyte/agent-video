import { defineStore } from 'pinia'

export type AgentCaptionDraft = {
  id: string
  start: number
  duration: number
  text: string
  x: number
  y: number
  fontSize?: number
  versionId?: string
  committed: boolean
}

export type AgentToolProgressItem = {
  id: string
  label: string
  done: boolean
}

export const useAgentStageStore = defineStore('agentStage', () => {
  const captionDraft = ref<AgentCaptionDraft | null>(null)
  const toolProgress = ref<AgentToolProgressItem[]>([])
  const pendingVersionId = ref<string | null>(null)
  const turnRevision = ref(0)

  function beginCaptionDraft(input: Omit<AgentCaptionDraft, 'committed'>): void {
    captionDraft.value = {
      ...input,
      committed: false,
    }
  }

  function commitCaptionDraft(versionId?: string): void {
    if (!captionDraft.value) {
      return
    }

    captionDraft.value = {
      ...captionDraft.value,
      versionId: versionId ?? captionDraft.value.versionId,
      committed: true,
    }

    window.setTimeout(() => {
      if (captionDraft.value?.committed) {
        captionDraft.value = null
      }
    }, 2400)
  }

  function updateCaptionDraftPosition(x: number, y: number): void {
    if (!captionDraft.value) {
      return
    }

    captionDraft.value = {
      ...captionDraft.value,
      x,
      y,
    }
  }

  function clearCaptionDraft(): void {
    captionDraft.value = null
  }

  function pushToolProgress(label: string): void {
    toolProgress.value.push({
      id: `tool-${Date.now()}-${toolProgress.value.length}`,
      label,
      done: false,
    })
  }

  function completeLatestToolProgress(): void {
    const latest = toolProgress.value.at(-1)

    if (latest) {
      latest.done = true
    }
  }

  function clearToolProgress(): void {
    toolProgress.value = []
  }

  function setPendingVersionId(id: string | null): void {
    pendingVersionId.value = id
  }

  function notifyTurnSettled(): void {
    turnRevision.value += 1
  }

  function resetForReel(): void {
    captionDraft.value = null
    toolProgress.value = []
    pendingVersionId.value = null
  }

  return {
    captionDraft,
    toolProgress,
    pendingVersionId,
    turnRevision,
    beginCaptionDraft,
    commitCaptionDraft,
    updateCaptionDraftPosition,
    clearCaptionDraft,
    pushToolProgress,
    completeLatestToolProgress,
    clearToolProgress,
    setPendingVersionId,
    notifyTurnSettled,
    resetForReel,
  }
})
