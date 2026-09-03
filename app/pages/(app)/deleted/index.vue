<script setup lang="ts">
import { useAppHeaderContext } from "~/composables/useAppHeaderContext";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useSnackbar } from "~/composables/useSnackbar";
import { useDeletedReelsList } from "~/features/reels/queries";
import {
  formatReelRelativeTime,
  reelPosterCaption,
  reelTitle,
} from "~/lib/reel-labels";
import type { ReelSummary } from "~/types/reel";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "stack",
  appHeaderLayout: "breadcrumbs",
  appHeaderShowTitle: true,
  appHeaderFlush: true,
  appHeaderHideDefaults: true,
  appHeaderBackTo: "/",
  appHeaderBackButton: true,
});

const { $trpc } = useNuxtApp();
const { setAppHeader, resetAppHeader } = useAppHeaderContext();
const { notifyReelsChanged } = useReelsRefresh();
const { showSnackbar } = useSnackbar();
const { data: deletedData, refetch: refetchDeleted } = useDeletedReelsList();

setAppHeader({ title: "Recently deleted" });

const reels = computed(() => deletedData.value ?? []);
const busyReelId = ref<string | null>(null);
const forceDeleteDialogOpen = ref(false);
const reelPendingForceDelete = ref<ReelSummary | null>(null);

onBeforeUnmount(() => {
  resetAppHeader();
});

function deletedLabel(reel: ReelSummary): string {
  if (reel.deletedAt) {
    return `Deleted ${formatReelRelativeTime(reel.deletedAt)}`;
  }

  return "Deleted recently";
}

async function handleRestore(reel: ReelSummary): Promise<void> {
  if (busyReelId.value !== null) {
    return;
  }

  busyReelId.value = reel.id;

  try {
    await $trpc.reels.restore.mutate({ reelId: reel.id });
    notifyReelsChanged();
    await refetchDeleted();
    showSnackbar("Reel restored to your library.", "success");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not restore this reel.";
    showSnackbar(message, "error");
  } finally {
    busyReelId.value = null;
  }
}

function requestForceDelete(reel: ReelSummary): void {
  reelPendingForceDelete.value = reel;
  forceDeleteDialogOpen.value = true;
}

function cancelForceDelete(): void {
  forceDeleteDialogOpen.value = false;
  reelPendingForceDelete.value = null;
}

async function confirmForceDelete(): Promise<void> {
  const reel = reelPendingForceDelete.value;

  if (reel === null || busyReelId.value !== null) {
    return;
  }

  busyReelId.value = reel.id;

  try {
    await $trpc.reels.forceDelete.mutate({ reelId: reel.id });
    await refetchDeleted();
    showSnackbar("Reel deleted permanently.", "success");
    cancelForceDelete();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not delete this reel permanently.";
    showSnackbar(message, "error");
  } finally {
    busyReelId.value = null;
  }
}
</script>

<template>
  <div class="app-page-shell flex flex-col gap-6">
    <p
      v-if="reels.length === 0"
      class="text-muted-foreground py-10 text-center text-sm"
    >
      No deleted reels.
    </p>

    <div v-else class="flex flex-col gap-3">
      <article
        v-for="reel in reels"
        :key="reel.id"
        class="border-border surface-raised flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="min-w-0">
          <p class="text-foreground truncate text-sm font-medium">
            {{ reelTitle(reel) }}
          </p>
          <p class="text-muted-faint mt-0.5 truncate text-[13px]">
            {{ reelPosterCaption(reel) }}
          </p>
          <p class="text-muted-faint mt-1 text-[13px]">
            {{ deletedLabel(reel) }}
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <v-btn
            variant="outlined"
            rounded="lg"
            density="comfortable"
            :loading="busyReelId === reel.id"
            @click="handleRestore(reel)"
          >
            Restore
          </v-btn>
          <v-btn
            variant="text"
            rounded="lg"
            density="comfortable"
            color="error"
            :disabled="busyReelId !== null && busyReelId !== reel.id"
            @click="requestForceDelete(reel)"
          >
            Delete forever
          </v-btn>
        </div>
      </article>
    </div>

    <v-dialog
      v-model="forceDeleteDialogOpen"
      max-width="420"
      attach="#app"
    >
      <v-card rounded="xl" class="pa-5">
        <v-card-title class="px-0 pt-0 text-lg font-bold">
          Delete forever?
        </v-card-title>
        <v-card-text class="text-muted-foreground px-0 pb-4 text-sm">
          <span class="text-foreground font-medium">{{
            reelPendingForceDelete
              ? reelTitle(reelPendingForceDelete)
              : "This reel"
          }}</span>
          will be removed permanently. This cannot be undone.
        </v-card-text>
        <v-card-actions class="justify-end gap-2 px-0 pb-0">
          <v-btn
            variant="text"
            rounded="lg"
            :disabled="busyReelId !== null"
            @click="cancelForceDelete"
          >
            Cancel
          </v-btn>
          <v-btn
            variant="flat"
            rounded="lg"
            color="error"
            :loading="busyReelId !== null"
            @click="confirmForceDelete"
          >
            Delete forever
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>
