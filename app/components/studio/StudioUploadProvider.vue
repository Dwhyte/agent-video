<script setup lang="ts">
import { useQueryCache } from "@pinia/colada";
import { toast } from "vue-sonner";

import { invalidateStudioReels } from "~/features/studio/mutations";
import { INBOX_PROJECT_SLUG } from "~/features/studio/queries";
import {
  studioUploadInjectionKey,
  type StudioUploadContext,
} from "~/composables/useStudioUpload";
import { UploadCancelledError } from "~/lib/directUpload";
import { uploadStudioFiles } from "~/lib/studioRawUpload";
import { toUserMessage } from "~/lib/toUserMessage";

const { $trpc } = useNuxtApp();
const queryCache = useQueryCache();
const fileInputRef = useTemplateRef<HTMLInputElement>("studioFileInput");
const isUploading = ref(false);

function openPicker(): void {
  if (isUploading.value) {
    return;
  }

  const input = fileInputRef.value;

  if (!input) {
    toast.error("Upload is not ready yet. Refresh the page.");
    return;
  }

  input.click();
}

async function onFilesSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const fileList = input.files;

  if (!fileList || fileList.length === 0) {
    return;
  }

  const files = Array.from(fileList).map((file, index) => ({
    id: `${Date.now()}-${index}`,
    file,
  }));

  input.value = "";

  isUploading.value = true;
  const toastId = `studio-upload-${Date.now()}`;

  toast.loading("Uploading — keep this tab open", { id: toastId });

  try {
    const reel = await $trpc.studio.createReel.mutate({
      projectSlug: INBOX_PROJECT_SLUG,
    });

    await uploadStudioFiles({
      trpc: $trpc,
      target: {
        projectSlug: reel.projectSlug,
        reelSlug: reel.slug,
      },
      files,
    });

    await invalidateStudioReels(queryCache, INBOX_PROJECT_SLUG);

    toast.success("Upload complete", { id: toastId });
  } catch (error) {
    if (error instanceof UploadCancelledError) {
      toast.dismiss(toastId);
      return;
    }

    toast.error(toUserMessage(error), { id: toastId });
  } finally {
    isUploading.value = false;
  }
}

const context: StudioUploadContext = {
  openPicker,
  isUploading,
};

provide(studioUploadInjectionKey, context);
</script>

<template>
  <input
    id="studio-upload-input"
    ref="studioFileInput"
    type="file"
    class="pointer-events-none fixed left-0 top-0 h-px w-px opacity-0"
    tabindex="-1"
    aria-hidden="true"
    multiple
    accept="video/*,image/*,.mov,.mp4,.m4v,video/quicktime"
    @change="onFilesSelected"
  />
  <slot />
</template>
