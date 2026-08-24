<script setup lang="ts">
import AppPaperDialog from '~/components/adaptive/AppPaperDialog.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useReelsRefresh } from '~/composables/useReelsRefresh'
import { useReelUpload } from '~/composables/useReelUpload'
import { NEW_PROJECT_OPTION_VALUE } from '~/constants/projects'

type ProjectOption = {
  id: string
  name: string
  isSystem: boolean
}

const { $trpc } = useNuxtApp()
const router = useRouter()
const {
  uploadOpen,
  closeCreateUpload,
  destinationProjectId,
  setDestinationProjectId,
} = useCreateSheet()
const { notifyReelsChanged } = useReelsRefresh()
const {
  isBusy,
  isFinalizing,
  canCancelUpload,
  displayProgress,
  uploadError,
  fileInput,
  openUploadPicker,
  uploadSelectedFile,
  cancelUpload,
} = useReelUpload()

const projects = ref<ProjectOption[]>([])
const isLoadingProjects = ref(false)
const selectedProjectId = ref<string | null>(null)
const pickerMode = ref<'existing' | 'new'>('existing')
const inlineProjectName = ref('')
const inlineProjectError = ref<string | null>(null)
const prompt = ref('')
const reelName = ref('')
const runSignatureNow = ref(true)
const selectedFile = ref<File | null>(null)
const selectedFileLabel = ref('')

const projectSelectItems = computed(() => {
  const items = projects.value.map((project) => ({
    title: project.name,
    value: project.id,
  }))

  items.push({
    title: 'New project…',
    value: NEW_PROJECT_OPTION_VALUE,
  })

  return items
})

const selectedProjectValue = computed(() =>
  pickerMode.value === 'new' ? NEW_PROJECT_OPTION_VALUE : selectedProjectId.value,
)

const isApplePlatform = computed(
  () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform),
)

const submitShortcutLabel = computed(() => (isApplePlatform.value ? '⌘ + ↵' : 'Ctrl + ↵'))

const canUpload = computed(
  () =>
    selectedFile.value !== null
    && !isBusy.value
    && (pickerMode.value === 'existing'
      ? selectedProjectId.value !== null
      : inlineProjectName.value.trim() !== ''),
)

watch(uploadOpen, (open) => {
  if (open) {
    void loadProjects()
    selectedFile.value = null
    selectedFileLabel.value = ''
    pickerMode.value = 'existing'
    inlineProjectName.value = ''
    inlineProjectError.value = null
    prompt.value = ''
    reelName.value = ''
    runSignatureNow.value = true
    window.addEventListener('keydown', handleWindowKeydown)
    return
  }

  window.removeEventListener('keydown', handleWindowKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleWindowKeydown)
})

function handleWindowKeydown(event: KeyboardEvent): void {
  if (!uploadOpen.value || isBusy.value) {
    return
  }

  if (!(event.metaKey || event.ctrlKey) || event.key !== 'Enter') {
    return
  }

  event.preventDefault()
  void handleUpload()
}

function handleProjectPick(value: string | null): void {
  if (value === NEW_PROJECT_OPTION_VALUE) {
    pickerMode.value = 'new'
    selectedProjectId.value = null
    return
  }

  pickerMode.value = 'existing'
  selectedProjectId.value = value
  inlineProjectName.value = ''
  inlineProjectError.value = null

  if (value) {
    setDestinationProjectId(value)
  }
}

async function loadProjects(): Promise<void> {
  isLoadingProjects.value = true

  try {
    projects.value = await $trpc.projects.list.query()

    const preferred =
      destinationProjectId.value
      ?? projects.value.find((project) => project.isSystem)?.id
      ?? projects.value[0]?.id
      ?? null

    selectedProjectId.value = preferred
  } finally {
    isLoadingProjects.value = false
  }
}

async function resolveProjectId(): Promise<string> {
  if (pickerMode.value === 'new') {
    const created = await $trpc.projects.create.mutate({
      name: inlineProjectName.value.trim(),
    })
    projects.value = [created, ...projects.value.filter((p) => p.id !== created.id)]
    selectedProjectId.value = created.id
    pickerMode.value = 'existing'
    setDestinationProjectId(created.id)
    inlineProjectName.value = ''
    return created.id
  }

  if (!selectedProjectId.value) {
    throw new Error('Choose a project.')
  }

  return selectedProjectId.value
}

function handleChooseFile(): void {
  openUploadPicker()
}

function handleFileInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  selectedFile.value = file
  selectedFileLabel.value = file?.name ?? ''
  input.value = ''
}

function handleCancel(): void {
  if (canCancelUpload.value) {
    cancelUpload()
    return
  }

  if (!isBusy.value) {
    closeCreateUpload()
  }
}

async function handleUpload(): Promise<void> {
  if (!selectedFile.value || !canUpload.value) {
    return
  }

  inlineProjectError.value = null

  try {
    const projectId = await resolveProjectId()
    await uploadSelectedFile(selectedFile.value, projectId, {
      name: reelName.value,
      prompt: prompt.value,
      autoRun: runSignatureNow.value,
    })
    closeCreateUpload()
    notifyReelsChanged()
    await router.push('/queue')
  } catch (error) {
    inlineProjectError.value =
      error instanceof Error ? error.message : 'Upload failed.'
  }
}
</script>

<template>
  <AppPaperDialog v-model="uploadOpen" title="Add Video" :max-width="598">
    <template #titleIcon>
      <v-icon icon="lucide:upload" size="18" />
    </template>

    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center gap-2">
        <v-btn
          variant="tonal"
          rounded="lg"
          class="bg-muted shrink-0"
          :disabled="isBusy"
          @click="handleChooseFile"
        >
          <template #prepend>
            <v-icon icon="lucide:file-video" size="16" />
          </template>
          Choose video
        </v-btn>
        <v-select
          :model-value="selectedProjectValue"
          :items="projectSelectItems"
          item-title="title"
          item-value="value"
          variant="solo-filled"
          flat
          rounded="lg"
          density="compact"
          hide-details
          class="min-w-[180px] flex-1"
          :disabled="isBusy || isLoadingProjects"
          :loading="isLoadingProjects"
          aria-label="Project"
          @update:model-value="handleProjectPick"
        />
        <p v-if="selectedFileLabel" class="text-muted-foreground w-full text-sm">
          {{ selectedFileLabel }}
        </p>
      </div>

      <v-text-field
        v-model="reelName"
        placeholder="Video name (optional)"
        variant="solo-filled"
        flat
        rounded="lg"
        density="comfortable"
        hide-details="auto"
        persistent-placeholder
        maxlength="255"
        :disabled="isBusy"
        aria-label="Video name"
      />

      <v-textarea
        v-model="prompt"
        placeholder="Special direction for this video only (optional)"
        variant="solo-filled"
        flat
        rounded="lg"
        density="comfortable"
        hide-details="auto"
        persistent-placeholder
        auto-grow
        no-resize
        rows="4"
        max-rows="8"
        :disabled="isBusy"
        aria-label="Prompt"
      />

      <v-text-field
        v-if="pickerMode === 'new'"
        v-model="inlineProjectName"
        placeholder="Enter project name"
        variant="solo-filled"
        flat
        rounded="lg"
        density="comfortable"
        hide-details="auto"
        :error-messages="inlineProjectError ? [inlineProjectError] : []"
        autofocus
        @keyup.enter="handleUpload"
      />

      <v-progress-linear
        v-if="isBusy"
        :model-value="displayProgress"
        color="primary"
        rounded
        height="6"
      />

      <v-alert v-if="uploadError" type="error" variant="tonal" rounded="lg">
        {{ uploadError }}
      </v-alert>
    </div>

    <template #footerStart>
      <v-switch
        v-model="runSignatureNow"
        label="Run Video"
        true-icon="lucide:check"
        false-icon="lucide:x"
        hide-details
        inset
        color="primary"
        thumb-color="primary"
        :disabled="isBusy"
      />
    </template>

    <template #footer>
      <v-btn
        variant="tonal"
        rounded="lg"
        size="large"
        :disabled="isFinalizing"
        @click="handleCancel"
      >
        Cancel
        <span
          class="bg-foreground/8 text-muted-foreground ml-2 hidden rounded-md px-1.5 py-0.5 font-mono text-[11px] leading-none sm:inline-flex"
        >
          ESC
        </span>
      </v-btn>
      <v-btn
        variant="flat"
        color="primary"
        size="large"
        :disabled="!canUpload"
        :loading="isBusy"
        @click="handleUpload"
      >
        Upload
        <span class="bg-primary-foreground/20 ml-2 hidden rounded-md px-1.5 py-0.5 font-mono text-[11px] leading-none sm:inline-flex">
          {{ submitShortcutLabel }}
        </span>
      </v-btn>
    </template>

    <input ref="fileInput" type="file" accept="video/*" class="hidden" @change="handleFileInput">
  </AppPaperDialog>
</template>

<style scoped>
:deep(.v-list-item) {
  border-radius: 8px;
}
</style>
