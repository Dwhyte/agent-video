<script setup lang="ts">
import { REEL_UPLOAD_ACCEPT } from "~/lib/reelUpload";
import { useCreateSheet } from "~/composables/useCreateSheet";

const { openUploadDialog } = useCreateSheet();

const isDragOver = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

function openPicker(): void {
  fileInput.value?.click();
}

function handleDragOver(event: DragEvent): void {
  event.preventDefault();
  isDragOver.value = true;
}

function handleDragLeave(): void {
  isDragOver.value = false;
}

function handleDrop(event: DragEvent): void {
  event.preventDefault();
  isDragOver.value = false;

  const files = event.dataTransfer?.files;

  if (files && files.length > 0) {
    openUploadDialog(files);
  }
}

function handleFileChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  const files = input.files;

  if (files && files.length > 0) {
    openUploadDialog(files);
  }

  input.value = "";
}
</script>

<template>
  <div
    class="border-border flex flex-col gap-3 rounded-2xl border border-dashed px-5 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between"
    :class="isDragOver ? 'border-primary bg-primary/5' : 'bg-muted/30'"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <input
      ref="fileInput"
      type="file"
      class="hidden"
      multiple
      :accept="REEL_UPLOAD_ACCEPT"
      @change="handleFileChange"
    />

    <div class="flex min-w-0 items-start gap-3">
      <v-icon
        icon="lucide:upload"
        size="22"
        class="text-primary mt-0.5 shrink-0"
      />
      <div class="min-w-0">
        <p class="text-foreground text-[13px] font-semibold">
          {{
            isDragOver
              ? "Drop to start a reel"
              : "Drop footage to start a reel"
          }}
        </p>
        <p class="text-muted-foreground mt-0.5 text-xs leading-snug">
          {{
            isDragOver
              ? "Every clip lands in one reel."
              : "Many clips in, one reel out — captions get written on the way."
          }}
        </p>
      </div>
    </div>

    <v-btn
      variant="outlined"
      rounded="lg"
      class="shrink-0"
      @click="openPicker"
    >
      Choose files
    </v-btn>
  </div>
</template>
