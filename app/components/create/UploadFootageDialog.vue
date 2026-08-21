<script setup lang="ts">
import AppActionButton from '~/components/AppActionButton.vue'
import AppPaperDialog from '~/components/adaptive/AppPaperDialog.vue'
import IconifyIcon from '~/components/IconifyIcon.vue'
import {
  NEW_PROJECT_OPTION_VALUE,
} from '~/constants/projects'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useReelUpload } from '~/composables/useReelUpload'

type ProjectOption = {
  id: string
  name: string
  isSystem: boolean
}

const { $trpc } = useNuxtApp()
const router = useRouter()
const {
  uploadOpen,
  closeUploadDialog,
  destinationProjectId,
  setDestinationProjectId,
} = useCreateSheet()

const {
  isUploading,
  uploadError,
  fileInput,
  openUploadPicker,
  uploadSelectedFile,
} = useReelUpload()

const projects = ref<ProjectOption[]>([])
const isLoadingProjects = ref(false)
const selectedProjectId = ref<string | null>(null)
const pickerMode = ref<'existing' | 'new'>('existing')
const inlineProjectName = ref('')
const inlineProjectError = ref<string | null>(null)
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

const canUpload = computed(
  () =>
    selectedFile.value !== null &&
    !isUploading.value &&
    (pickerMode.value === 'existing'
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
  }
})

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
      destinationProjectId.value ??
      projects.value.find((project) => project.isSystem)?.id ??
      projects.value[0]?.id ??
      null

    selectedProjectId.value = preferred
  } finally {
    isLoadingProjects.value = false
  }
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

async function handleUpload(): Promise<void> {
  if (!selectedFile.value || !canUpload.value) {
    return
  }

  inlineProjectError.value = null

  try {
    const projectId = await resolveProjectId()
    const reelId = await uploadSelectedFile(selectedFile.value, projectId)
    closeUploadDialog()
    await router.push(`/reels/${reelId}`)
  } catch (error) {
    inlineProjectError.value =
      error instanceof Error ? error.message : 'Upload failed.'
  }
}
</script>

<template>
  <AppPaperDialog v-model="uploadOpen" title="Upload footage" :max-width="520">
    <template #titleIcon>
      <IconifyIcon name="lucide:upload" class="size-[18px] text-[#111111]" />
    </template>

    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap gap-2">
        <v-btn
          variant="tonal"
          rounded="lg"
          class="bg-[#f3f4f6] text-[#111111]"
          :disabled="isUploading"
          @click="handleChooseFile"
        >
          <template #prepend>
            <IconifyIcon name="lucide:file-video" class="size-4" />
          </template>
          Choose video
        </v-btn>
        <p v-if="selectedFileLabel" class="self-center text-sm text-[#6b7280]">
          {{ selectedFileLabel }}
        </p>
      </div>

      <div>
        <p class="mb-2 text-sm font-medium text-[#374151]">Add to</p>
        <v-select
          :model-value="pickerMode === 'new' ? NEW_PROJECT_OPTION_VALUE : selectedProjectId"
          :items="projectSelectItems"
          :loading="isLoadingProjects"
          variant="outlined"
          rounded="lg"
          density="comfortable"
          hide-details
          placeholder="Choose a project"
          :disabled="isUploading"
          @update:model-value="handleProjectPick"
        />
      </div>

      <div v-if="pickerMode === 'new'">
        <v-text-field
          v-model="inlineProjectName"
          label="Project name"
          variant="outlined"
          rounded="lg"
          density="comfortable"
          hide-details="auto"
          :error-messages="inlineProjectError ? [inlineProjectError] : []"
          autofocus
        />
      </div>

      <v-alert
        v-if="uploadError"
        type="error"
        variant="tonal"
        rounded="lg"
      >
        {{ uploadError }}
      </v-alert>
    </div>

    <template #footer>
      <v-btn
        variant="outlined"
        rounded="lg"
        :disabled="isUploading"
        @click="closeUploadDialog"
      >
        Cancel
      </v-btn>
      <AppActionButton
        :block="false"
        :disabled="!canUpload"
        :loading="isUploading"
        @click="handleUpload"
      >
        Upload
      </AppActionButton>
    </template>

    <input
      ref="fileInput"
      type="file"
      accept="video/*"
      class="hidden"
      @change="handleFileInput"
    >
  </AppPaperDialog>
</template>
