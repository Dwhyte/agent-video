<script setup lang="ts">
defineProps<{
  isPlaying: boolean
  isMuted: boolean
}>()

const emit = defineEmits<{
  togglePlay: []
  stepBack: []
  stepForward: []
  toggleMute: []
  toggleFullscreen: []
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
