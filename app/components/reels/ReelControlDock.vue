<script setup lang="ts">
import type { PinActionTag } from '@prisma/client'
import PinActionMenu from '~/components/reels/PinActionMenu.vue'

defineProps<{
  isPlaying: boolean
  isMuted: boolean
  currentTime: number
  canPin: boolean
}>()

const emit = defineEmits<{
  togglePlay: []
  stepBack: []
  stepForward: []
  toggleMute: []
  toggleFullscreen: []
  pinSelect: [payload: { actionTag: PinActionTag; timestampStart: number }]
}>()
</script>

<template>
  <nav
    class="reel-control-dock shrink-0"
    aria-label="Video controls"
  >
    <div
      data-floating-container-inner
      class="bottom-nav-pill rounded-[14px] bg-shell-ink px-1.5 py-1.5 shadow-[0_12px_30px_rgba(10,10,11,0.45)]"
    >
      <div class="flex flex-col items-center gap-1.5">
        <v-tooltip location="start" content-class="app-ui-tooltip" :open-delay="350">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              :icon="isPlaying ? 'lucide:pause' : 'lucide:play'"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              aria-label="Play or pause"
              @click="emit('togglePlay')"
            />
          </template>
          {{ isPlaying ? 'Pause' : 'Play' }}
        </v-tooltip>

        <v-tooltip location="start" content-class="app-ui-tooltip" :open-delay="350">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon="lucide:skip-back"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              aria-label="Step back"
              @click="emit('stepBack')"
            />
          </template>
          Step back
        </v-tooltip>

        <v-tooltip location="start" content-class="app-ui-tooltip" :open-delay="350">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon="lucide:skip-forward"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              aria-label="Step forward"
              @click="emit('stepForward')"
            />
          </template>
          Step forward
        </v-tooltip>

        <PinActionMenu
          :timestamp-start="currentTime"
          :disabled="!canPin"
          location="start"
          @select="emit('pinSelect', $event)"
        >
          <template #activator="{ props: menuActivatorProps }">
            <v-btn
              v-bind="menuActivatorProps"
              icon="lucide:map-pin"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              aria-label="Pin action at playhead"
              title="Pin at playhead"
            />
          </template>
        </PinActionMenu>

        <v-tooltip location="start" content-class="app-ui-tooltip" :open-delay="350">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              :icon="isMuted ? 'lucide:volume-x' : 'lucide:volume-2'"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              aria-label="Toggle mute"
              @click="emit('toggleMute')"
            />
          </template>
          {{ isMuted ? 'Unmute' : 'Mute' }}
        </v-tooltip>

        <v-tooltip location="start" content-class="app-ui-tooltip" :open-delay="350">
          <template #activator="{ props: tooltipProps }">
            <v-btn
              v-bind="tooltipProps"
              icon="lucide:maximize"
              variant="text"
              rounded="lg"
              density="comfortable"
              class="bottom-nav-action shrink-0 text-white"
              aria-label="Toggle fullscreen"
              @click="emit('toggleFullscreen')"
            />
          </template>
          Fullscreen
        </v-tooltip>
      </div>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav-action.v-btn {
  width: 40px;
  height: 40px;
}

.bottom-nav-action :deep(.v-icon) {
  font-size: 20px;
}
</style>
