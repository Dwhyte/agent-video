<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useDisplay } from "vuetify";

import ChatPanel from "~/components/chat/ChatPanel.vue";
import ReelTranscriptPanel from "~/components/reels/ReelTranscriptPanel.vue";
import { useReel } from "~/features/reels/queries";
import type { RemotionSpeechItem } from "~/remotion/types";

const DRAWER_WIDTH = 450;

const route = useRoute();
const drawerOpen = ref(false);
const display = useDisplay();
const isDesktop = computed(() => display.mdAndUp.value);
const enabled = computed(() => route.meta.appPanelEnd === "assistant");
const activeTab = ref<"chat" | "transcript">("chat");

const reelId = computed(() => {
  const id = route.params.reelId;

  return typeof id === "string" ? id : "";
});

const { data: reel } = useReel(reelId);

const speechLines = computed((): RemotionSpeechItem[] => {
  const composition = reel.value?.currentVersion?.composition as
    | { tracks?: { speech?: RemotionSpeechItem[] } }
    | null
    | undefined;

  return composition?.tracks?.speech ?? [];
});

const latestRun = computed(() => reel.value?.latestRun ?? null);

const isTranscribing = computed(() => {
  const status = latestRun.value?.status;

  return status === "queued" || status === "running";
});

watch(isTranscribing, (active) => {
  if (active) {
    activeTab.value = "transcript";
  }
});

function syncDrawerOpenState(): void {
  if (!enabled.value || !isDesktop.value) {
    drawerOpen.value = false;

    return;
  }

  drawerOpen.value = true;
}

watch([enabled, isDesktop], syncDrawerOpenState, { immediate: true });
</script>

<template>
  <v-navigation-drawer
    v-if="enabled"
    v-model="drawerOpen"
    location="end"
    floating
    order="2"
    class="app-chat-drawer surface-chrome-panel-end"
    :width="DRAWER_WIDTH"
    :temporary="!isDesktop"
    disable-resize-watcher
  >
    <div class="flex h-full min-h-0 flex-col">
      <div class="border-border flex shrink-0 gap-1 border-b px-3 py-2">
        <v-btn
          variant="text"
          size="small"
          class="text-none"
          :color="activeTab === 'chat' ? 'primary' : undefined"
          @click="activeTab = 'chat'"
        >
          Chat
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          class="text-none"
          :color="activeTab === 'transcript' ? 'primary' : undefined"
          @click="activeTab = 'transcript'"
        >
          Transcript
        </v-btn>
      </div>

      <ChatPanel v-if="activeTab === 'chat'" class="min-h-0 flex-1" />
      <ReelTranscriptPanel
        v-else
        class="min-h-0 flex-1"
        :speech="speechLines"
        :transcribing="isTranscribing"
        :failed="latestRun?.status === 'failed'"
        :headline="latestRun?.headline"
      />
    </div>
  </v-navigation-drawer>
</template>
