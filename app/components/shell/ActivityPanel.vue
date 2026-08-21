<script setup lang="ts">
import { useActivityPanelStore } from '~/stores/activityPanel'

const activityPanel = useActivityPanelStore()
</script>

<template>
  <div class="flex h-full flex-col">
    <div
      class="flex items-center justify-between border-b border-on-surface/10 px-4 py-1.5"
    >
      <h2 class="m-0 text-sm font-semibold text-on-surface">
        AI Chat
      </h2>
      <v-btn
        icon
        variant="text"
        density="comfortable"
        aria-label="Close AI chat"
        @click="activityPanel.close()"
      >
        <v-icon icon="lucide:x" size="18" />
      </v-btn>
    </div>

    <div
      class="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center text-sm text-on-surface/50"
    >
      No chats yet.
    </div>
  </div>
</template>
