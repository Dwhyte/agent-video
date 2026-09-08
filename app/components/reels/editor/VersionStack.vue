<script setup lang="ts">
import EarlierVersionRow from '~/components/reels/editor/EarlierVersionRow.vue'
import VersionHeroCard from '~/components/reels/editor/VersionHeroCard.vue'
import VersionTakeCard from '~/components/reels/editor/VersionTakeCard.vue'
import VersionToolbar from '~/components/reels/editor/VersionToolbar.vue'
import type { CompositionDocument } from '~/lib/reels/versionRow'
import { clipIsInCut, VERSION_CARD_HEIGHT, VERSION_CARD_WIDTH } from '~/lib/reels/versionRow'

export type VersionTake = {
  id: string
  name: string
  durationSeconds: number | null
  posterUrl: string | null
  overlayText?: string | null
}

export type EarlierVersion = {
  versionNumber: number
  durationSeconds: number
  receipt: string | null
  posterUrl: string | null
}

const TAKE_GAP = 10

const props = defineProps<{
  showCut: boolean
  cutting: boolean
  versionTag: string
  durationLabel: string | null
  receipt: string | null
  takes: VersionTake[]
  composition: CompositionDocument | null
  playing?: boolean
  earlierVersions?: EarlierVersion[]
}>()

const emit = defineEmits<{
  play: []
}>()

const spreadOpen = ref(true)

const showTakeChips = computed(() => props.showCut && !props.cutting && spreadOpen.value)

const stripWidth = computed(() => {
  if (props.takes.length === 0) {
    return 0
  }

  if (!spreadOpen.value) {
    return 0
  }

  return props.takes.length * (VERSION_CARD_WIDTH + TAKE_GAP) - TAKE_GAP
})

function takeInCut(takeId: string): boolean | null {
  if (!showTakeChips.value) {
    return null
  }

  return clipIsInCut(takeId, props.composition)
}

function takeOffset(index: number): number {
  if (spreadOpen.value) {
    return index * (VERSION_CARD_WIDTH + TAKE_GAP)
  }

  const behind = Math.min(index, 3)

  return -(VERSION_CARD_WIDTH + 14) + behind * 13
}

function takeDelay(index: number): string {
  const delay = spreadOpen.value
    ? index * 45
    : (props.takes.length - 1 - index) * 30

  return `${delay}ms`
}

function takeStyle(index: number): Record<string, string> {
  const behind = Math.min(index, 3)
  const visible = spreadOpen.value || index < 4

  return {
    left: `${takeOffset(index)}px`,
    width: `${VERSION_CARD_WIDTH}px`,
    height: `${VERSION_CARD_HEIGHT}px`,
    zIndex: spreadOpen.value ? '1' : String(5 - behind),
    opacity: visible ? '1' : '0',
    transform: spreadOpen.value ? 'none' : `scale(${1 - behind * 0.035})`,
    transitionDelay: takeDelay(index),
  }
}

function toggleSpread(): void {
  spreadOpen.value = !spreadOpen.value
}

watch(
  () => props.showCut,
  (ready) => {
    if (ready) {
      spreadOpen.value = true
    }
  },
)
</script>

<template>
  <Transition name="version-stack">
    <section v-if="showCut || cutting" key="version-row" class="flex flex-col">
      <div class="flex flex-wrap items-center gap-[9px] pb-3">
        <span
          class="flex-none rounded-md px-2 py-[3px] font-mono text-xs font-medium"
          :class="showCut ? 'bg-foreground text-white' : 'bg-muted text-muted-foreground'"
        >
          {{ versionTag }}
        </span>
        <span
          class="text-primary bg-primary/10 inline-flex h-[22px] flex-none items-center gap-1.5 whitespace-nowrap rounded-md px-[9px] text-[11.5px] font-semibold"
        >
          <span v-if="cutting" class="version-spinner" aria-hidden="true" />
          <span v-else class="bg-primary size-1.5 flex-none rounded-full" />
          {{ cutting ? 'Making the cut' : 'New cut' }}
        </span>
        <span
          v-if="durationLabel && showCut"
          class="text-muted-foreground font-mono text-xs font-medium"
        >
          {{ durationLabel }}
        </span>
        <span
          v-if="receipt && showCut"
          class="text-muted-foreground flex-none text-[12.5px]"
        >
          {{ receipt }}
        </span>
      </div>

      <div class="version-row-scroll overflow-x-auto overflow-y-visible pb-0.5">
        <div class="relative flex items-start pt-10">
          <div class="relative z-[6] flex-none">
            <VersionToolbar
              :playing="playing"
              :spread-open="spreadOpen"
              @play="emit('play')"
              @toggle-spread="toggleSpread"
            />
            <VersionHeroCard
              :version-tag="versionTag"
              :duration-label="showCut ? durationLabel : null"
              :cutting="cutting"
            >
              <slot />
            </VersionHeroCard>
          </div>

          <div
            class="version-take-strip relative flex-none"
            :style="{ width: `${stripWidth}px`, height: `${VERSION_CARD_HEIGHT}px` }"
          >
            <VersionTakeCard
              v-for="(take, index) in takes"
              :key="take.id"
              class="version-take-abs"
              :style="takeStyle(index)"
              :name="take.name"
              :duration-seconds="take.durationSeconds"
              :poster-url="take.posterUrl"
              :in-cut="takeInCut(take.id)"
              :overlay-text="take.overlayText"
              :shimmer="cutting && !take.posterUrl"
            />
          </div>
        </div>
      </div>

      <div v-if="cutting" class="mt-3">
        <div class="bg-muted h-1 overflow-hidden rounded-full">
          <div class="bg-primary version-progress h-full w-2/3 rounded-full" />
        </div>
        <p class="text-primary mt-2 flex items-center gap-2 text-[12.5px] font-medium">
          <span class="version-spinner" aria-hidden="true" />
          Making the cut
        </p>
      </div>

      <div
        v-if="earlierVersions && earlierVersions.length > 0"
        class="mt-7 flex flex-col gap-7"
      >
        <EarlierVersionRow
          v-for="version in earlierVersions"
          :key="version.versionNumber"
          :version-tag="`v${version.versionNumber}`"
          :duration-seconds="version.durationSeconds"
          :receipt="version.receipt"
          :poster-url="version.posterUrl"
        />
      </div>
    </section>
  </Transition>
</template>

<style scoped>
.version-row-scroll {
  scrollbar-width: none;
}

.version-row-scroll::-webkit-scrollbar {
  display: none;
}

.version-take-strip {
  transition: width 0.34s cubic-bezier(0.22, 0.8, 0.28, 1);
}

.version-take-abs {
  position: absolute;
  top: 0;
  transition:
    left 0.34s cubic-bezier(0.22, 0.8, 0.28, 1),
    transform 0.3s cubic-bezier(0.22, 0.8, 0.28, 1),
    opacity 0.2s ease;
}

.version-spinner {
  width: 10px;
  height: 10px;
  flex: none;
  border: 1.7px solid color-mix(in oklab, var(--primary) 30%, transparent);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: version-spin 0.7s linear infinite;
}

.version-progress {
  animation: version-progress-pulse 1.4s ease-in-out infinite;
}

.version-stack-enter-active,
.version-stack-leave-active {
  transition:
    opacity 0.35s ease,
    transform 0.35s ease;
}

.version-stack-enter-from {
  opacity: 0;
  transform: translateY(12px);
}

.version-stack-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@keyframes version-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes version-progress-pulse {
  0%,
  100% {
    opacity: 0.7;
  }

  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .version-spinner,
  .version-progress,
  .version-take-strip,
  .version-take-abs,
  .version-stack-enter-active,
  .version-stack-leave-active {
    animation: none;
    transition: none;
  }
}
</style>
