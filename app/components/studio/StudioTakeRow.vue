<script setup lang="ts">
import type { StudioReelsListData } from '~/features/studio/queries'
import { useCopyMediaUrl, useRetryShadow } from '~/features/studio/mutations'
import { toUserMessage } from '~/lib/toUserMessage'

type Take = StudioReelsListData[number]['takes'][number]

const props = defineProps<{
  take: Take
  uploadProgress?: number | null
}>()

const retryShadow = useRetryShadow()
const copyMediaUrl = useCopyMediaUrl()
const { showSnackbar } = useSnackbar()
const copying = ref(false)

const label = computed(() => {
  if (props.uploadProgress != null && props.take.proxyStatus === 'uploading') {
    return `Uploading… ${props.uploadProgress}%`
  }

  switch (props.take.proxyStatus) {
    case 'pending':
    case 'processing':
      return 'Creating preview…'
    case 'ready':
      return 'Ready'
    case 'failed':
      return props.take.encodeError ?? 'Shadow encode failed'
    case 'skipped':
      return 'Stored'
    default:
      return props.take.proxyStatus
  }
})

async function onCopyLink(): Promise<void> {
  copying.value = true

  try {
    await copyMediaUrl(props.take.id)
    showSnackbar('Link copied')
  } catch (error) {
    showSnackbar(toUserMessage(error))
  } finally {
    copying.value = false
  }
}

function onRetry(): void {
  retryShadow.mutate(props.take.id)
}
</script>

<template>
  <div
    class="flex flex-col gap-2 rounded-lg border border-[var(--ui-border)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="min-w-0">
      <p class="truncate text-sm font-medium text-[var(--ui-text)]">
        {{ take.filename }}
      </p>
      <p class="text-xs text-[var(--ui-text-muted)]">
        {{ label }}
      </p>
    </div>
    <div class="flex shrink-0 gap-2">
      <UButton
        v-if="take.proxyStatus === 'ready'"
        size="xs"
        variant="soft"
        :loading="copying"
        @click="onCopyLink"
      >
        Copy link
      </UButton>
      <UButton
        v-if="take.proxyStatus === 'failed'"
        size="xs"
        variant="outline"
        :loading="retryShadow.isLoading.value"
        @click="onRetry"
      >
        Retry
      </UButton>
      <UButton
        v-if="take.proxyStatus === 'skipped'"
        size="xs"
        variant="soft"
        :loading="copying"
        @click="onCopyLink"
      >
        Copy link
      </UButton>
    </div>
  </div>
</template>
