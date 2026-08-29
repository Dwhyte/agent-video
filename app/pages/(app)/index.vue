<script setup lang="ts">
import { useDisplay } from "vuetify";

import ReelPosterGrid from "~/components/reels/ReelPosterGrid.vue";
import { useCreateSheet } from "~/composables/useCreateSheet";
import { useReelsRefresh } from "~/composables/useReelsRefresh";
import { useFirstName } from "~/composables/useFirstName";
import { useGreeting } from "~/composables/useGreeting";
import { useMe } from "~/features/auth/queries";
import { useWorkspaceRunsStore } from "~/stores/workspaceRuns";
import type { ReelSummary } from "~/types/reel";

definePageMeta({
  layout: "app",
  middleware: ["auth"],
  appHeaderMode: "stack",
  appHeaderBottomBorder: true,
  appHeaderBackButton: false,
  appHeaderHideDefaults: true,
  appHeaderShowTitle: false,
});

const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const { $trpc } = useNuxtApp();
const { data: user } = useMe();
const firstName = useFirstName(user);
const { greeting, greetingIcon, greetingColor } = useGreeting();
const { openUploadDialog } = useCreateSheet();
const { tick: reelsRefreshTick } = useReelsRefresh();
const workspaceRuns = useWorkspaceRunsStore();

const reels = ref<ReelSummary[]>([]);
const isLoadingReels = ref(true);

const mergedReels = computed(() => workspaceRuns.mergeReels(reels.value));

async function loadReels(): Promise<void> {
  isLoadingReels.value = true;
  try {
    reels.value = await $trpc.reels.list.query();
  } finally {
    isLoadingReels.value = false;
  }
}

onMounted(() => {
  void loadReels();
});

watch(reelsRefreshTick, () => {
  void loadReels();
});
</script>

<template>
  <div class="app-page-shell">
    <Teleport v-if="isDesktop" defer to="#app-header-actions">
      <v-btn
        variant="tonal"
        rounded="lg"
        density="compact"
        aria-label="New reel"
        class="bg-black text-white"
        @click="openUploadDialog"
      >
        New reel
      </v-btn>
    </Teleport>

    <h1 class="app-page-title flex items-center gap-2.5">
      <v-icon :icon="greetingIcon" :class="greetingColor" size="28" />
      <span>{{ greeting }}, {{ firstName }}</span>
    </h1>

    <section v-if="isLoadingReels || mergedReels.length > 0" class="mt-8">
      <div class="mb-3 flex items-center gap-1.5">
        <h2 class="app-section-heading">Recent</h2>
        <v-icon
          icon="lucide:chevron-right"
          size="16"
          class="text-muted-foreground"
        />
      </div>

      <div v-if="isLoadingReels" class="flex justify-center py-10">
        <v-progress-circular indeterminate color="primary" size="32" />
      </div>

      <ReelPosterGrid v-else :reels="mergedReels" layout="scroll" />
    </section>
  </div>
</template>
