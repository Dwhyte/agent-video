<script setup lang="ts">
import AppActionButton from '~/components/AppActionButton.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'

definePageMeta({
  layout: 'app',
  middleware: ['auth'],
})

const { $trpc } = useNuxtApp()
const { openUploadDialog } = useCreateSheet()

const reels = ref<Awaited<ReturnType<typeof $trpc.reels.list.query>>>([])
const isLoading = ref(true)

async function loadReels(): Promise<void> {
  isLoading.value = true
  reels.value = await $trpc.reels.list.query()
  isLoading.value = false
}

onMounted(() => {
  void loadReels()
})

const statusColor = (status: string): string => {
  if (status === 'ready') return 'success'
  if (status === 'processing') return 'warning'
  if (status === 'approved') return 'primary'
  if (status === 'failed') return 'error'
  return 'default'
}
</script>

<template>
  <div class="app-page-shell max-w-5xl">
    <div class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 class="app-page-title">
          Review Queue
        </h1>
        <p class="app-page-lead">
          Upload footage, review drafts, and pin revisions.
        </p>
      </div>

      <AppActionButton
        :block="false"
        prepend-icon="lucide:upload"
        @click="openUploadDialog"
      >
        Upload footage
      </AppActionButton>
    </div>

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
        :to="`/reels/${reel.id}`"
      >
        <v-card-text class="flex items-center justify-between gap-4 py-5">
          <div>
            <p class="font-medium text-foreground">
              Reel {{ reel.id.slice(0, 8) }}
            </p>
            <p class="mt-1 text-sm text-muted-foreground">
              {{ reel.projectName }} · v{{ reel.latestVersionNumber ?? '—' }} ·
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
