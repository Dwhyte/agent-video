<script setup lang="ts">
import { useStudioReels } from "~/features/studio/queries";
import { useStudioUpload } from "~/composables/useStudioUpload";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
});

const { openPicker, isUploading } = useStudioUpload();
const { data: reels, status, refresh } = useStudioReels();

const list = computed(() => reels.value ?? []);

const needsPoll = computed(() =>
  list.value.some((reel) =>
    (reel.takes ?? []).some((take) =>
      ["pending", "processing"].includes(take.proxyStatus),
    ),
  ),
);

let pollTimer: ReturnType<typeof setInterval> | null = null;

watch(
  needsPoll,
  (active) => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }

    if (!active) {
      return;
    }

    pollTimer = setInterval(() => {
      void refresh();
    }, 4000);
  },
  { immediate: true },
);

onUnmounted(() => {
  if (pollTimer) {
    clearInterval(pollTimer);
  }
});
</script>

<template>
  <div class="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-8">
    <div v-if="status === 'pending'" class="flex flex-1 items-center justify-center">
      <UIcon name="i-tabler-loader-2" class="size-8 animate-spin text-[var(--ui-text-muted)]" />
    </div>

    <div
      v-else-if="status === 'error'"
      class="flex flex-1 flex-col items-center justify-center gap-4 text-center"
    >
      <p class="text-sm text-[var(--ui-text-muted)]">
        Could not load reels. Try again.
      </p>
      <UButton variant="outline" @click="refresh()"> Retry </UButton>
    </div>

    <div
      v-else-if="list.length === 0"
      class="flex flex-1 flex-col items-center justify-center gap-4 text-center"
    >
      <p class="text-lg text-[var(--ui-text-muted)]">Add your first reel</p>
      <UButton type="button" :loading="isUploading" @click="openPicker">
        Add reel
      </UButton>
    </div>

    <template v-else>
      <div class="flex items-center justify-between gap-3">
        <h1 class="text-lg font-semibold">Inbox</h1>
        <UButton type="button" size="sm" :loading="isUploading" @click="openPicker">
          Add reel
        </UButton>
      </div>
      <div class="flex flex-col gap-4">
        <StudioReelCard v-for="reel in list" :key="reel.id" :reel="reel" />
      </div>
    </template>
  </div>
</template>
