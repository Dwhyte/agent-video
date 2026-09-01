<script setup lang="ts">
import { isImageMedia } from "~/lib/mediaKind";
import { formatTimestamp } from "~/lib/mediaUpload";
import {
  REEL_POSTER_CARD_HEIGHT,
  REEL_POSTER_CARD_WIDTH,
  reelCanOpenEditor,
  reelPosterAgentLine,
  reelPosterCaption,
  reelPosterSrc,
  reelPosterState,
  reelPosterStateLabel,
  reelPosterVersion,
  reelTitle,
} from "~/lib/reel-labels";
import { useLocalSourcePreviewStore } from "~/stores/localSourcePreview";
import type { ReelSummary } from "~/types/reel";

withDefaults(
  defineProps<{
    reels: ReelSummary[];
    layout?: "scroll" | "wrap";
    startingRunIds?: Set<string>;
  }>(),
  {
    layout: "wrap",
    startingRunIds: () => new Set(),
  },
);

const emit = defineEmits<{
  run: [reelId: string];
}>();

function isStartingRun(reelId: string, startingRunIds: Set<string>): boolean {
  return startingRunIds.has(reelId);
}

const localSourcePreview = useLocalSourcePreviewStore();

function posterSrc(reel: ReelSummary): string | null {
  return reelPosterSrc(reel, localSourcePreview.urlFor(reel.id, 0));
}

function isStillPreview(reel: ReelSummary): boolean {
  return isImageMedia(reel.mediaMimeType, posterSrc(reel));
}

function posterDuration(reel: ReelSummary): string | null {
  if (reel.durationSeconds === null || reel.durationSeconds <= 0) {
    return null;
  }

  return formatTimestamp(reel.durationSeconds);
}

function handlePlay(reel: ReelSummary, event: MouseEvent): void {
  if (reelCanOpenEditor(reel)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  emit("run", reel.id);
}

function agentToneClass(reel: ReelSummary): string {
  const state = reelPosterState(reel.status);

  if (state === "working" || state === "ready") {
    return "text-primary-strong";
  }

  return "text-muted-faint";
}
</script>

<template>
  <TransitionGroup
    appear
    name="reel-poster"
    tag="div"
    class="reel-poster-grid relative"
    :class="
      layout === 'scroll'
        ? 'reel-poster-grid--scroll flex overflow-x-auto pb-2'
        : 'reel-poster-grid--wrap'
    "
    :style="{
      '--reel-poster-card-width': `${REEL_POSTER_CARD_WIDTH}px`,
      '--reel-poster-card-height': `${REEL_POSTER_CARD_HEIGHT}px`,
    }"
  >
    <div
      v-for="(reel, index) in reels"
      :key="reel.id"
      class="reel-poster-card group"
      :class="{ 'reel-poster-card--lead': index === 0 }"
      :style="{ '--stagger-index': index }"
    >
      <NuxtLink
        :to="`/reels/${reel.id}`"
        class="reel-poster-card__link"
        :data-state="reelPosterState(reel.status)"
      >
        <div class="reel-poster-card__frame">
          <img
            v-if="posterSrc(reel) && isStillPreview(reel)"
            :src="posterSrc(reel)!"
            alt=""
            class="reel-poster-card__media"
          />
          <video
            v-else-if="posterSrc(reel)"
            :src="posterSrc(reel)!"
            class="reel-poster-card__media"
            muted
            playsinline
            preload="metadata"
          />
          <div v-else class="reel-poster-card__empty">
            <v-icon icon="lucide:image" size="22" class="text-[#b4b4bc]" />
            <p class="reel-poster-card__empty-hint">
              First frame — {{ reelTitle(reel) }}
            </p>
          </div>

          <div class="reel-poster-card__ring" aria-hidden="true" />
          <div class="reel-poster-card__cap" aria-hidden="true" />
          <div class="reel-poster-card__fade" aria-hidden="true" />

          <div class="reel-poster-card__pill">
            <span class="reel-poster-card__dot" />
            {{ reelPosterStateLabel(reelPosterState(reel.status)) }}
          </div>

          <div v-if="posterDuration(reel)" class="reel-poster-card__dur">
            {{ posterDuration(reel) }}
          </div>

          <div class="reel-poster-card__hover">
            <button
              v-if="!reelCanOpenEditor(reel)"
              type="button"
              class="reel-poster-card__play"
              aria-label="Run reel"
              :disabled="isStartingRun(reel.id, startingRunIds)"
              @click="handlePlay(reel, $event)"
            >
              <v-progress-circular
                v-if="isStartingRun(reel.id, startingRunIds)"
                indeterminate
                size="18"
                width="2"
                color="#1a1a22"
              />
              <svg
                v-else
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            </button>
            <div v-else class="reel-poster-card__play" aria-hidden="true">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-0.5 px-0.5 pt-[9px]">
          <div class="flex items-center justify-between gap-2">
            <p
              class="min-w-0 truncate text-sm font-medium tracking-[-0.01em] text-foreground"
            >
              {{ reelTitle(reel) }}
            </p>
            <p
              v-if="reelPosterVersion(reel)"
              class="text-muted-faint shrink-0 text-[13px] font-medium"
            >
              {{ reelPosterVersion(reel) }}
            </p>
          </div>
          <p class="text-muted-faint truncate text-[13px]">
            {{ reelPosterCaption(reel) }}
          </p>
          <p
            v-if="reelPosterAgentLine(reel)"
            class="mt-0.5 flex min-w-0 items-center gap-[5px] text-[13px] font-medium tracking-[-0.005em]"
            :class="agentToneClass(reel)"
          >
            <span
              v-if="reelPosterState(reel.status) === 'working'"
              class="border-primary-edge border-t-primary size-[9px] shrink-0 animate-spin rounded-full border-[1.6px] motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span class="min-w-0 truncate">
              {{ reelPosterAgentLine(reel) }}
            </span>
          </p>
        </div>
      </NuxtLink>
    </div>
  </TransitionGroup>
</template>

<style scoped>
.reel-poster-grid {
  --reel-poster-card-width: 269px;
  --reel-poster-card-height: 440px;
}

.reel-poster-grid--wrap {
  display: grid;
  grid-template-columns: repeat(auto-fill, var(--reel-poster-card-width));
  gap: 18px 16px;
  align-items: start;
  justify-content: start;
}

.reel-poster-grid--scroll {
  gap: 16px;
  scrollbar-width: thin;
  scroll-snap-type: x proximity;
}

.reel-poster-card {
  width: var(--reel-poster-card-width);
  flex: none;
  scroll-snap-align: start;
}

.reel-poster-card__link {
  display: flex;
  cursor: pointer;
  flex-direction: column;
  text-decoration: none;
}

.reel-poster-card__frame {
  position: relative;
  overflow: hidden;
  width: var(--reel-poster-card-width);
  height: var(--reel-poster-card-height);
  border-radius: 14px;
  background: #e9e9e4;
  box-shadow: 0 1px 2px rgb(20 20 24 / 0.07);
  transition:
    transform 180ms ease,
    box-shadow 180ms ease;
}

.reel-poster-card:hover .reel-poster-card__frame {
  transform: translateY(-2px);
  box-shadow: 0 12px 30px rgb(20 20 24 / 0.2);
}

.reel-poster-card__media {
  pointer-events: none;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.reel-poster-card__empty {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px 12px;
  text-align: center;
}

.reel-poster-card__empty-hint {
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.35;
  color: #9a9aa6;
}

.reel-poster-card__ring {
  pointer-events: none;
  position: absolute;
  inset: 0;
  border-radius: 14px;
  box-shadow: inset 0 0 0 1px rgb(20 20 24 / 0.07);
}

.reel-poster-card__link[data-state="ready"] .reel-poster-card__ring {
  box-shadow: inset 0 0 0 1.5px var(--primary-edge);
}

.reel-poster-card__cap {
  display: none;
  pointer-events: none;
  position: absolute;
  top: 0;
  right: 14px;
  left: 14px;
  height: 2.5px;
  border-radius: 0 0 2px 2px;
  background: var(--primary);
}

.reel-poster-card__link[data-state="ready"] .reel-poster-card__cap,
.reel-poster-card__link[data-state="working"] .reel-poster-card__cap {
  display: block;
}

.reel-poster-card__link[data-state="working"] .reel-poster-card__cap {
  background: linear-gradient(90deg, transparent, var(--primary), transparent);
  background-size: 220% 100%;
  animation: reel-poster-shim 1.4s linear infinite;
}

.reel-poster-card__fade {
  pointer-events: none;
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 64px;
  border-radius: 0 0 14px 14px;
  background: linear-gradient(to top, rgb(12 12 16 / 0.58), transparent);
}

.reel-poster-card__pill {
  position: absolute;
  top: 8px;
  left: 8px;
  display: inline-flex;
  height: 21px;
  align-items: center;
  gap: 5px;
  padding: 0 8px;
  border-radius: 7px;
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: -0.005em;
  white-space: nowrap;
  backdrop-filter: blur(8px);
}

.reel-poster-card__dot {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
}

.reel-poster-card__link[data-state="working"] .reel-poster-card__pill,
.reel-poster-card__link[data-state="ready"] .reel-poster-card__pill {
  color: var(--primary-deep);
}

.reel-poster-card__link[data-state="working"] .reel-poster-card__pill {
  background: color-mix(in srgb, var(--primary-soft) 96%, transparent);
}

.reel-poster-card__link[data-state="ready"] .reel-poster-card__pill {
  background: rgb(255 255 255 / 0.94);
}

.reel-poster-card__link[data-state="working"] .reel-poster-card__dot,
.reel-poster-card__link[data-state="ready"] .reel-poster-card__dot {
  background: var(--primary);
}

.reel-poster-card__link[data-state="working"] .reel-poster-card__dot {
  animation: reel-poster-glow 1.4s ease-in-out infinite;
}

.reel-poster-card__link[data-state="raw"] .reel-poster-card__pill {
  color: #4c4c56;
  background: rgb(255 255 255 / 0.9);
}

.reel-poster-card__link[data-state="raw"] .reel-poster-card__dot {
  background: #b4b4bc;
}

.reel-poster-card__link[data-state="live"] .reel-poster-card__pill {
  color: #14663f;
  background: rgb(232 245 238 / 0.95);
}

.reel-poster-card__link[data-state="live"] .reel-poster-card__dot {
  background: #1c8a56;
}

.reel-poster-card__link[data-state="failed"] .reel-poster-card__pill {
  color: #9a2a2a;
  background: rgb(253 237 237 / 0.96);
}

.reel-poster-card__link[data-state="failed"] .reel-poster-card__dot {
  background: #d14343;
}

.reel-poster-card__dur {
  position: absolute;
  bottom: 8px;
  left: 9px;
  font-family: "JetBrains Mono", ui-monospace, monospace;
  font-size: 10.5px;
  font-weight: 500;
  color: #fff;
  text-shadow: 0 1px 3px rgb(0 0 0 / 0.5);
}

.reel-poster-card__hover {
  pointer-events: none;
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: rgb(12 12 16 / 0.18);
  opacity: 0;
  transition: opacity 160ms ease;
}

.reel-poster-card:hover .reel-poster-card__hover {
  pointer-events: auto;
  opacity: 1;
}

.reel-poster-card__play {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.92);
  color: #1a1a22;
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.3);
  cursor: pointer;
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
  transform: translateY(8px);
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

@keyframes reel-poster-shim {
  to {
    background-position: -220% 0;
  }
}

@keyframes reel-poster-glow {
  50% {
    opacity: 0.35;
  }
}

@media (prefers-reduced-motion: reduce) {
  .reel-poster-card__frame,
  .reel-poster-card__hover,
  .reel-poster-enter-active,
  .reel-poster-appear-active,
  .reel-poster-leave-active,
  .reel-poster-move {
    transition: none;
  }

  .reel-poster-card:hover .reel-poster-card__frame {
    transform: none;
  }

  .reel-poster-card__link[data-state="working"] .reel-poster-card__cap,
  .reel-poster-card__link[data-state="working"] .reel-poster-card__dot {
    animation: none;
  }
}
</style>
