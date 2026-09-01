<script setup lang="ts">
import { useQueryCache } from '@pinia/colada'

import AppActionButton from '~/components/AppActionButton.vue'
import { ASSET_KEYS, useAssetsList } from '~/features/assets/queries'
import { uploadFilesDirect } from '~/lib/directUpload'
import { toUserMessage } from '~/lib/toUserMessage'

definePageMeta({
  layout: 'app',
  middleware: ['auth'],
  appHeaderMode: 'stack',
  appHeaderBackTo: '/',
  appHeaderLayout: 'breadcrumbs',
  appHeaderHideDefaults: true,
  appHeaderBottomBorder: true,
})

const { $trpc } = useNuxtApp()
const queryCache = useQueryCache()
const { data: assetsData, isPending } = useAssetsList()

const assets = computed(() => assetsData.value ?? [])
const isUploading = ref(false)
const uploadError = ref<string | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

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
    const [uploaded] = await uploadFilesDirect({
      trpc: $trpc,
      files: [{ id: file.name, file }],
    })

    await $trpc.assets.createFromUpload.mutate({
      storageKey: uploaded!.storageKey,
      tags: ['upload'],
      caption: file.name,
    })

    await queryCache.invalidateQueries({ key: ASSET_KEYS.root })
  } catch (error) {
    uploadError.value = toUserMessage(error, 'Upload failed. Try again.')
  } finally {
    isUploading.value = false
    input.value = ''
  }
}

async function toggleExcluded(
  assetId: string,
  excludedFromBank: boolean,
): Promise<void> {
  await $trpc.assets.setExcluded.mutate({ assetId, excludedFromBank })
  await queryCache.invalidateQueries({ key: ASSET_KEYS.root })
}
</script>

<template>
  <div class="app-page-shell max-w-6xl">
    <div class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 class="app-page-title">
          Asset Bank
        </h1>
        <p class="app-page-lead">
          Images uploaded during editing appear here automatically.
        </p>
      </div>

      <AppActionButton
        :block="false"
        prepend-icon="lucide:image-plus"
        :loading="isUploading"
        @click="openUploadPicker"
      >
        Upload image
      </AppActionButton>
    </div>

    <input
      ref="fileInput"
      type="file"
      accept="image/*"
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

    <div v-if="isPending" class="mt-10 flex justify-center">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <div
      v-else
      class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <v-card
        v-for="asset in assets"
        :key="asset.id"
        class="overflow-hidden rounded-2xl"
        variant="outlined"
        :class="asset.excludedFromBank ? 'opacity-60' : ''"
      >
        <v-img
          :src="asset.url"
          height="180"
          cover
          class="bg-muted"
        />
        <v-card-text class="space-y-3">
          <div class="flex flex-wrap gap-2">
            <v-chip
              v-for="tag in asset.tags"
              :key="tag"
              size="x-small"
              variant="tonal"
            >
              {{ tag }}
            </v-chip>
          </div>
          <p v-if="asset.caption" class="text-sm text-foreground">
            {{ asset.caption }}
          </p>
          <v-switch
            :model-value="asset.excludedFromBank"
            label="Exclude from bank"
            hide-details
            color="primary"
            @update:model-value="(value) => toggleExcluded(asset.id, Boolean(value))"
          />
        </v-card-text>
      </v-card>
    </div>
  </div>
</template>
