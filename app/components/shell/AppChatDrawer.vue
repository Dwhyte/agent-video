<script setup lang="ts">
import { computed, ref } from "vue";

import ChatPanel from "~/components/chat/ChatPanel.vue";
import ReelRail from "~/components/reels/ReelRail.vue";
import ReelTranscriptPanel from "~/components/reels/ReelTranscriptPanel.vue";
import { useReel } from "~/features/reels/queries";
import { isTranscribeRun, isTranscribeRunActive } from "~/lib/reelRun";
import type { RemotionSpeechItem } from "~/remotion/types";

const route = useRoute();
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

const isTranscribing = computed(() => isTranscribeRunActive(latestRun.value));

const transcribeFailed = computed(
  () =>
    isTranscribeRun(latestRun.value) && latestRun.value?.status === "failed",
);
</script>

<template>
  <v-sheet
    rounded="lg"
    elevation="0"
    flat
    class="app-chat-drawer surface-chrome-panel-end h-full min-h-0 w-full overflow-hidden border shadow-sm"
    height="100%"
  >
    <div class="flex h-full min-h-0 flex-col">
      <div class="flex shrink-0 items-center justify-between">
        <div class="flex items-center gap-1">
          <v-btn variant="text" size="small" class="text-none">
            Close
          </v-btn>
        </div>
      </div>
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

      <div v-if="activeTab === 'chat'" class="flex min-h-0 flex-1 flex-col">
        <div class="shrink-0 px-3 pt-2">
          <ReelRail />
        </div>
        <ChatPanel class="min-h-0 flex-1" />
      </div>
      <ReelTranscriptPanel
        v-else
        class="min-h-0 flex-1"
        :speech="speechLines"
        :transcribing="isTranscribing"
        :failed="transcribeFailed"
        :headline="latestRun?.headline"
      />
    </div>
  </v-sheet>
</template>
