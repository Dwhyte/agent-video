<script setup lang="ts">
import AppActionButton from '~/components/AppActionButton.vue'
import { PIN_ACTION_OPTIONS, formatTimestamp } from '~/lib/mediaUpload'

definePageMeta({
  layout: 'app',
  middleware: ['auth'],
  appHeaderBackTo: '/queue',
})

const route = useRoute()
const { $trpc } = useNuxtApp()

const reelId = computed(() => route.params.reelId as string)

const reel = ref<Awaited<ReturnType<typeof $trpc.reels.get.query>> | null>(null)
const isLoading = ref(true)
const loadError = ref<string | null>(null)

const selectedVersionId = ref<string | null>(null)
const currentTime = ref(0)
const duration = ref(0)

const pinTimestamp = ref(0)
const pinActionTag = ref<(typeof PIN_ACTION_OPTIONS)[number]['value']>('trim')
const pinNote = ref('')
const pinError = ref<string | null>(null)

const isSavingPin = ref(false)
const isSubmittingBatch = ref(false)
const isApproving = ref(false)

const videoRef = ref<HTMLVideoElement | null>(null)

const selectedVersion = computed(() => {
  if (!reel.value) {
    return null
  }

  return (
    reel.value.versions.find((version) => version.id === selectedVersionId.value)
    ?? reel.value.currentVersion
  )
})

const openPins = computed(
  () => selectedVersion.value?.pins.filter((pin) => pin.status === 'open') ?? [],
)

async function loadReel(): Promise<void> {
  isLoading.value = true
  loadError.value = null

  try {
    reel.value = await $trpc.reels.get.query({ reelId: reelId.value })
    selectedVersionId.value = reel.value.currentVersion?.id ?? null
  } catch (error) {
    loadError.value =
      error instanceof Error ? error.message : 'Could not load reel.'
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  void loadReel()
})

watch(
  () => route.params.reelId,
  () => {
    void loadReel()
  },
)

function onTimeUpdate(): void {
  if (!videoRef.value) {
    return
  }

  currentTime.value = videoRef.value.currentTime
}

function onLoadedMetadata(): void {
  if (!videoRef.value) {
    return
  }

  duration.value = videoRef.value.duration
}

function capturePinTimestamp(): void {
  pinTimestamp.value = currentTime.value
}

async function savePin(): Promise<void> {
  if (!reel.value || !selectedVersion.value) {
    return
  }

  pinError.value = null
  isSavingPin.value = true

  try {
    await $trpc.pins.create.mutate({
      reelId: reel.value.id,
      versionId: selectedVersion.value.id,
      timestampStart: pinTimestamp.value,
      actionTag: pinActionTag.value,
      note: pinNote.value.trim() || null,
    })

    pinNote.value = ''
    await loadReel()
  } catch (error) {
    pinError.value =
      error instanceof Error ? error.message : 'Could not save pin.'
  } finally {
    isSavingPin.value = false
  }
}

async function submitBatch(): Promise<void> {
  if (!reel.value) {
    return
  }

  isSubmittingBatch.value = true

  try {
    await $trpc.reels.submitRevisionBatch.mutate({ reelId: reel.value.id })
    await loadReel()
  } finally {
    isSubmittingBatch.value = false
  }
}

async function approveReel(): Promise<void> {
  if (!reel.value) {
    return
  }

  isApproving.value = true

  try {
    await $trpc.reels.approve.mutate({ reelId: reel.value.id })
    await loadReel()
  } finally {
    isApproving.value = false
  }
}

const pollTimer = ref<ReturnType<typeof setInterval> | null>(null)

watch(
  () => reel.value?.status,
  (status) => {
    if (pollTimer.value) {
      clearInterval(pollTimer.value)
      pollTimer.value = null
    }

    if (status === 'processing') {
      pollTimer.value = setInterval(() => {
        void loadReel()
      }, 4000)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (pollTimer.value) {
    clearInterval(pollTimer.value)
  }
})
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 md:px-6">
    <div v-if="isLoading" class="flex justify-center py-16">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <v-alert
      v-else-if="loadError"
      type="error"
      variant="tonal"
      rounded="lg"
    >
      {{ loadError }}
    </v-alert>

    <template v-else-if="reel && selectedVersion">
      <div class="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
        <div class="space-y-4">
          <div class="overflow-hidden rounded-2xl bg-black">
            <video
              ref="videoRef"
              class="aspect-video w-full bg-black"
              controls
              :src="selectedVersion.mediaUrl ?? undefined"
              @timeupdate="onTimeUpdate"
              @loadedmetadata="onLoadedMetadata"
            />
          </div>

          <div class="flex flex-wrap gap-2">
            <v-chip
              v-for="version in reel.versions"
              :key="version.id"
              :color="version.id === selectedVersion.id ? 'primary' : undefined"
              variant="tonal"
              @click="selectedVersionId = version.id"
            >
              v{{ version.versionNumber }}
            </v-chip>
          </div>

          <div class="flex flex-wrap gap-3">
            <AppActionButton
              :block="false"
              :disabled="reel.status !== 'ready' || openPins.length === 0"
              :loading="isSubmittingBatch"
              prepend-icon="lucide:send"
              @click="submitBatch"
            >
              Submit {{ openPins.length }} pin{{ openPins.length === 1 ? '' : 's' }}
            </AppActionButton>

            <AppActionButton
              :block="false"
              :disabled="reel.status !== 'ready'"
              :loading="isApproving"
              prepend-icon="lucide:badge-check"
              @click="approveReel"
            >
              Approve as-is
            </AppActionButton>
          </div>
        </div>

        <div class="space-y-4">
          <v-card class="rounded-2xl" variant="outlined">
            <v-card-title class="pt-5 text-lg font-semibold">
              Pin feedback
            </v-card-title>
            <v-card-text class="space-y-4">
              <p class="text-sm text-muted-foreground">
                Playhead: {{ formatTimestamp(currentTime) }}
              </p>

              <v-btn
                variant="outlined"
                rounded="lg"
                block
                @click="capturePinTimestamp"
              >
                Use current timestamp
              </v-btn>

              <v-text-field
                :model-value="formatTimestamp(pinTimestamp)"
                label="Pinned at"
                readonly
                variant="solo-filled"
                flat
                rounded="xl"
              />

              <v-select
                v-model="pinActionTag"
                :items="PIN_ACTION_OPTIONS"
                item-title="label"
                item-value="value"
                label="Action tag"
                variant="solo-filled"
                flat
                rounded="xl"
              />

              <v-textarea
                v-model="pinNote"
                label="Optional note"
                rows="3"
                auto-grow
                variant="solo-filled"
                flat
                rounded="xl"
              />

              <v-alert
                v-if="pinError"
                type="error"
                variant="tonal"
                rounded="lg"
              >
                {{ pinError }}
              </v-alert>

              <AppActionButton
                :loading="isSavingPin"
                :disabled="reel.status !== 'ready'"
                prepend-icon="lucide:map-pin"
                @click="savePin"
              >
                Save pin
              </AppActionButton>
            </v-card-text>
          </v-card>

          <v-card class="rounded-2xl" variant="outlined">
            <v-card-title class="pt-5 text-lg font-semibold">
              Pins on this version
            </v-card-title>
            <v-card-text>
              <div v-if="selectedVersion.pins.length === 0" class="text-sm text-muted-foreground">
                No pins yet.
              </div>
              <ul v-else class="space-y-3">
                <li
                  v-for="pin in selectedVersion.pins"
                  :key="pin.id"
                  class="rounded-xl border border-border px-3 py-3"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-medium text-foreground">
                      {{ formatTimestamp(pin.timestampStart) }}
                    </span>
                    <v-chip size="x-small" variant="tonal">
                      {{ pin.status }}
                    </v-chip>
                  </div>
                  <p class="mt-1 text-sm text-muted-foreground">
                    {{ pin.actionTag.replaceAll('_', ' ') }}
                  </p>
                  <p v-if="pin.note" class="mt-2 text-sm text-foreground">
                    {{ pin.note }}
                  </p>
                </li>
              </ul>
            </v-card-text>
          </v-card>
        </div>
      </div>
    </template>
  </div>
</template>
