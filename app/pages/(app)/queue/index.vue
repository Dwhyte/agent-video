<script setup lang="ts">
import AppActionButton from '~/components/AppActionButton.vue'
import { uploadFile } from '~/lib/mediaUpload'

definePageMeta({
  layout: 'app',
  middleware: ['auth'],
})

const { $trpc } = useNuxtApp()
const router = useRouter()

const reels = ref<Awaited<ReturnType<typeof $trpc.reels.list.query>>>([])
const isLoading = ref(true)
const isUploading = ref(false)
const uploadError = ref<string | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

async function loadReels(): Promise<void> {
  isLoading.value = true
  reels.value = await $trpc.reels.list.query()
  isLoading.value = false
}

onMounted(() => {
  void loadReels()
})

function openUploadPicker(): void {
  fileInput.value?.click()
}

async function onFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  if (!file) {
    return
  }

  uploadError.value = null
  isUploading.value = true

  try {
    const slots = await $trpc.uploads.createPresignedUrls.mutate({
      files: [
        {
          filename: file.name,
          contentType: file.type || 'video/mp4',
          size: file.size,
        },
      ],
    })
    const slot = slots[0]

    if (!slot) {
      throw new Error('Upload slot was not returned.')
    }

    await uploadFile(slot, file)

    const created = await $trpc.reels.createFromUpload.mutate({
      storageKey: slot.storageKey,
      originalFilename: file.name,
    })

    await router.push(`/queue/${created.id}`)
  } catch (error) {
    uploadError.value =
      error instanceof Error ? error.message : 'Upload failed.'
  } finally {
    isUploading.value = false
    input.value = ''
  }
}

const statusColor = (status: string): string => {
  if (status === 'ready') return 'success'
  if (status === 'processing') return 'warning'
  if (status === 'approved') return 'primary'
  if (status === 'failed') return 'error'
  return 'default'
}
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-8 md:px-6">
    <div class="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 class="font-display text-3xl font-extrabold tracking-tight text-foreground">
          Review Queue
        </h1>
        <p class="mt-2 text-muted-foreground">
          Upload footage, review drafts, and pin revisions.
        </p>
      </div>

      <AppActionButton
        :block="false"
        prepend-icon="lucide:upload"
        :loading="isUploading"
        @click="openUploadPicker"
      >
        Upload footage
      </AppActionButton>
    </div>

    <input
      ref="fileInput"
      type="file"
      accept="video/*"
      class="hidden"
      @change="onFileSelected"
    >

    <v-alert
      v-if="uploadError"
      type="error"
      variant="tonal"
      class="mt-6"
      rounded="lg"
    >
      {{ uploadError }}
    </v-alert>

    <div v-if="isLoading" class="mt-10 flex justify-center">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div v-else-if="reels.length === 0" class="mt-10">
      <v-card class="surface-raised rounded-2xl" variant="outlined">
        <v-card-text class="py-10 text-center">
          <v-icon icon="lucide:clapperboard" size="40" class="text-muted-foreground" />
          <p class="mt-4 text-lg font-medium text-foreground">
            No reels yet
          </p>
          <p class="mt-2 text-muted-foreground">
            Upload raw footage to generate your first AI draft.
          </p>
        </v-card-text>
      </v-card>
    </div>

    <div v-else class="mt-8 grid gap-4">
      <v-card
        v-for="reel in reels"
        :key="reel.id"
        class="surface-raised rounded-2xl"
        variant="outlined"
        :to="`/queue/${reel.id}`"
      >
        <v-card-text class="flex items-center justify-between gap-4 py-5">
          <div>
            <p class="font-medium text-foreground">
              Reel {{ reel.id.slice(0, 8) }}
            </p>
            <p class="mt-1 text-sm text-muted-foreground">
              v{{ reel.latestVersionNumber ?? '—' }} ·
              {{ new Date(reel.createdAt).toLocaleString() }}
            </p>
          </div>
          <v-chip :color="statusColor(reel.status)" size="small" variant="tonal">
            {{ reel.status }}
          </v-chip>
        </v-card-text>
      </v-card>
    </div>
  </div>
</template>
