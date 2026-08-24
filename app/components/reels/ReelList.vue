<script setup lang="ts">
import {
  reelCanOpenEditor,
  reelIsActive,
  reelListSubtitle,
  reelRunLabel,
  reelStatusColor,
  reelTitle,
} from '~/lib/reel-labels'
import type { ReelSummary } from '~/types/reel'

defineProps<{
  reels: ReelSummary[]
  emptyMessage: string
  startingRunIds: Set<string>
}>()

const emit = defineEmits<{
  run: [reelId: string]
}>()

function isStartingRun(reelId: string, startingRunIds: Set<string>): boolean {
  return startingRunIds.has(reelId)
}
</script>

<template>
  <div class="surface-raised overflow-hidden rounded-2xl">
    <p
      v-if="reels.length === 0"
      class="text-muted-foreground px-5 py-10 text-center text-sm"
    >
      {{ emptyMessage }}
    </p>
    <ul v-else class="divide-border divide-y" role="list">
      <li v-for="reel in reels" :key="reel.id">
        <NuxtLink
          v-if="reelCanOpenEditor(reel)"
          :to="`/reels/${reel.id}`"
          class="hover:bg-muted/40 flex items-center gap-3 px-4 py-3 no-underline transition-colors"
        >
          <div
            class="bg-muted flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl"
            :class="{ 'ring-primary/35 ring-1': reelIsActive(reel) }"
          >
            <video
              v-if="reel.mediaUrl"
              :src="reel.mediaUrl"
              class="size-full object-cover"
              muted
              playsinline
              preload="metadata"
            />
            <v-icon
              v-else
              :icon="reelIsActive(reel) ? 'lucide:sparkles' : 'lucide:clapperboard'"
              size="18"
              :class="reelIsActive(reel) ? 'text-primary' : 'text-muted-foreground'"
            />
          </div>

          <div class="min-w-0 flex-1">
            <p class="text-foreground truncate text-[13px] font-medium">
              {{ reelTitle(reel) }}
            </p>
            <p class="text-muted-foreground mt-0.5 flex items-center gap-1.5 truncate text-xs">
              <v-icon
                v-if="reelIsActive(reel)"
                icon="lucide:sparkles"
                size="12"
                class="reel-list__agent-icon text-primary shrink-0"
              />
              <span class="truncate">{{ reelListSubtitle(reel) }}</span>
            </p>
          </div>

          <v-chip
            :color="reelStatusColor(reel.status)"
            size="small"
            variant="tonal"
            label
            :ripple="false"
            class="shrink-0 font-medium"
          >
            {{ reelRunLabel(reel) }}
          </v-chip>
        </NuxtLink>

        <div
          v-else
          class="flex items-center gap-3 px-4 py-3"
        >
          <div
            class="bg-muted flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl"
          >
            <video
              v-if="reel.mediaUrl"
              :src="reel.mediaUrl"
              class="size-full object-cover"
              muted
              playsinline
              preload="metadata"
            />
            <v-icon
              icon="lucide:clapperboard"
              size="18"
              class="text-muted-foreground"
            />
          </div>

          <div class="min-w-0 flex-1">
            <p class="text-foreground truncate text-[13px] font-medium">
              {{ reelTitle(reel) }}
            </p>
            <p class="text-muted-foreground mt-0.5 truncate text-xs">
              {{ reelListSubtitle(reel) }}
            </p>
          </div>

          <div class="flex shrink-0 items-center gap-2">
            <v-chip
              :color="reelStatusColor(reel.status)"
              size="small"
              variant="tonal"
              label
              :ripple="false"
              class="font-medium"
            >
              {{ reelRunLabel(reel) }}
            </v-chip>
            <v-btn
              v-if="reel.status === 'uploaded'"
              variant="flat"
              color="primary"
              size="small"
              rounded="lg"
              :loading="isStartingRun(reel.id, startingRunIds)"
              @click="emit('run', reel.id)"
            >
              Run
            </v-btn>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.reel-list__agent-icon {
  animation: reel-list-pulse 1.6s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .reel-list__agent-icon {
    animation: none;
  }
}

@keyframes reel-list-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.45;
  }
}
</style>
