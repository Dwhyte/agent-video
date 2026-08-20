<script setup lang="ts">
import IconifyIcon from '~/components/IconifyIcon.vue'
import { useCreateSheet } from '~/composables/useCreateSheet'
import { useReelUpload } from '~/composables/useReelUpload'

const { closeCreateSheet } = useCreateSheet()
const {
  isUploading,
  uploadError,
  fileInput,
  openUploadPicker,
  onFileSelected,
} = useReelUpload()

async function handleUploadSelected(event: Event): Promise<void> {
  await onFileSelected(event)
  closeCreateSheet()
}

function handleUploadClick(): void {
  openUploadPicker()
}
</script>

<template>
  <div class="create-action-menu">
    <button
      type="button"
      class="create-action-row"
      :disabled="isUploading"
      @click="handleUploadClick"
    >
      <span class="create-action-row__icon">
        <IconifyIcon name="lucide:upload" class="size-5" />
      </span>
      <span class="create-action-row__copy">
        <span class="create-action-row__label">Upload footage</span>
        <span class="create-action-row__hint">Start a new reel from raw video</span>
      </span>
    </button>

    <button type="button" class="create-action-row" disabled>
      <span class="create-action-row__icon">
        <IconifyIcon name="lucide:link" class="size-5" />
      </span>
      <span class="create-action-row__copy">
        <span class="create-action-row__label">Paste a link</span>
        <span class="create-action-row__hint">Coming soon</span>
      </span>
      <IconifyIcon name="lucide:lock" class="size-4 text-muted-foreground" />
    </button>

    <button type="button" class="create-action-row" disabled>
      <span class="create-action-row__icon">
        <IconifyIcon name="lucide:folder-plus" class="size-5" />
      </span>
      <span class="create-action-row__copy">
        <span class="create-action-row__label">New project</span>
        <span class="create-action-row__hint">Coming soon</span>
      </span>
      <IconifyIcon name="lucide:lock" class="size-4 text-muted-foreground" />
    </button>

    <v-alert
      v-if="uploadError"
      type="error"
      variant="tonal"
      rounded="lg"
      class="mt-4"
    >
      {{ uploadError }}
    </v-alert>

    <input
      ref="fileInput"
      type="file"
      accept="video/*"
      class="hidden"
      @change="handleUploadSelected"
    >
  </div>
</template>

<style scoped>
.create-action-menu {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.create-action-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.875rem;
  border-radius: var(--radius-xl);
  border: 1px solid var(--elevation-raised-border);
  background: var(--elevation-raised);
  padding: 0.875rem 1rem;
  text-align: left;
  transition: background-color 0.15s ease;
}

.create-action-row:not(:disabled):hover {
  background: color-mix(in srgb, var(--foreground) 4%, var(--elevation-raised));
}

.create-action-row:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.create-action-row__icon {
  display: flex;
  width: 2.5rem;
  height: 2.5rem;
  shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--primary) 12%, transparent);
  color: var(--primary);
}

.create-action-row__copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.125rem;
}

.create-action-row__label {
  font-size: var(--app-text-ui);
  font-weight: 600;
  color: var(--foreground);
}

.create-action-row__hint {
  font-size: var(--app-text-meta);
  color: var(--muted-foreground);
}
</style>
