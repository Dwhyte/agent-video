<script setup lang="ts">
import {
  reelCanOpenEditor,
  reelIsActive,
  reelRunLabel,
  reelRunProgressWidth,
  reelTitle,
} from '~/lib/reel-labels'
import { isImageMedia } from '~/lib/mediaKind'
import type { ReelSummary } from '~/types/reel'

withDefaults(
  defineProps<{
    reels: ReelSummary[]
    layout?: 'scroll' | 'wrap'
    startingRunIds?: Set<string>
  }>(),
  {
    layout: 'wrap',
    startingRunIds: () => new Set(),
  },
)

const emit = defineEmits<{
  run: [reelId: string]
}>()

function isStartingRun(reelId: string, startingRunIds: Set<string>): boolean {
  return startingRunIds.has(reelId)
}

function isStillPreview(reel: ReelSummary): boolean {
  return isImageMedia(reel.mediaMimeType, reel.mediaUrl)
}
</script>

<template>
  <TransitionGroup
    appear
    name="reel-poster"
    tag="div"
    class="reel-poster-grid relative flex gap-4"
    :class="layout === 'scroll' ? 'reel-poster-grid--scroll overflow-x-auto pb-2' : 'flex-wrap'"
  >
    <div
      v-for="(reel, index) in reels"
      :key="reel.id"
      class="reel-poster-card group"
      :class="{
        'reel-poster-card--lead': index === 0,
        'shrink-0': layout === 'scroll',
      }"
      :style="{ '--stagger-index': index }"
    >
      <NuxtLink
        v-if="reelCanOpenEditor(reel)"
        :to="`/reels/${reel.id}`"
        class="block no-underline"
      >
        <div class="reel-poster-card__frame overflow-hidden rounded-2xl bg-shell-ink">
          <div class="relative aspect-9/16 w-[148px] md:w-[168px]">
            <img
              v-if="reel.mediaUrl && isStillPreview(reel)"
              :src="reel.mediaUrl"
              alt=""
              class="size-full object-cover opacity-80"
            />
            <video
              v-else-if="reel.mediaUrl"
              :src="reel.mediaUrl"
              class="size-full object-cover opacity-80"
              muted
              playsinline
              preload="metadata"
            />
            <div v-else class="flex size-full items-center justify-center bg-[#17171e]">
              <v-icon icon="lucide:clapperboard" size="28" class="text-white/40" />
            </div>
            <div class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-3 pb-3 pt-8">
              <p class="truncate text-[13px] font-medium text-white">
                {{ reelTitle(reel) }}
              </p>
              <p class="mt-0.5 truncate text-xs text-white/70">
                {{ reelRunLabel(reel) }}
              </p>
            </div>
            <div
              v-if="reelIsActive(reel) && reelRunProgressWidth(reel)"
              class="bg-white/20 absolute inset-x-0 bottom-0 h-[3px]"
            >
              <div
                class="bg-primary h-full"
                :style="{ width: reelRunProgressWidth(reel) ?? '0%' }"
              />
            </div>
          </div>
        </div>
      </NuxtLink>

      <div v-else>
        <div class="reel-poster-card__frame overflow-hidden rounded-2xl bg-shell-ink">
          <div class="relative aspect-9/16 w-[148px] md:w-[168px]">
            <div class="flex size-full items-center justify-center bg-[#17171e]">
              <v-icon icon="lucide:clapperboard" size="28" class="text-white/40" />
            </div>
            <div class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 to-transparent px-3 pb-3 pt-8">
              <p class="truncate text-[13px] font-medium text-white">
                {{ reelTitle(reel) }}
              </p>
              <p class="mt-0.5 truncate text-xs text-white/70">
                {{ reelRunLabel(reel) }}
              </p>
            </div>
            <div
              v-if="reelIsActive(reel) && reelRunProgressWidth(reel)"
              class="bg-white/20 absolute inset-x-0 bottom-0 h-[3px]"
            >
              <div
                class="bg-primary h-full"
                :style="{ width: reelRunProgressWidth(reel) ?? '0%' }"
              />
            </div>
            <div class="absolute inset-0 flex items-center justify-center">
              <v-btn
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
        </div>
      </div>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.reel-poster-grid--scroll {
  scrollbar-width: thin;
  scroll-snap-type: x proximity;
}

.reel-poster-card {
  scroll-snap-align: start;
}

.reel-poster-enter-active,
.reel-poster-appear-active {
  transition:
    opacity 560ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 560ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: calc(var(--stagger-index, 0) * 95ms);
}

.reel-poster-leave-active {
  position: absolute;
  z-index: 0;
  pointer-events: none;
  transition:
    opacity 160ms ease,
    transform 160ms ease;
  transition-delay: 0ms;
}

.reel-poster-enter-from,
.reel-poster-appear-from {
  opacity: 0;
  transform: translateX(-16px);
}

.reel-poster-card--lead.reel-poster-enter-from,
.reel-poster-card--lead.reel-poster-appear-from {
  transform: none;
}

.reel-poster-leave-to {
  opacity: 0;
  transform: scale(0.98);
}

.reel-poster-move {
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.reel-poster-card__frame {
  transition:
    transform 180ms ease,
    box-shadow 180ms ease;
}

.reel-poster-card:hover .reel-poster-card__frame {
  transform: translateY(-2px);
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.12);
}

@media (prefers-reduced-motion: reduce) {
  .reel-poster-card__frame {
    transition: none;
  }

  .reel-poster-card:hover .reel-poster-card__frame {
    transform: none;
  }

  .reel-poster-enter-active,
  .reel-poster-appear-active,
  .reel-poster-leave-active,
  .reel-poster-move {
    transition: none;
  }
}
</style>
