<script setup lang="ts">
import ReelRowOverflowMenu from "~/components/reels/ReelRowOverflowMenu.vue";
import ReelSelectToggle from "~/components/reels/ReelSelectToggle.vue";
import {
  formatReelRelativeTime,
  reelActionVerb,
  reelIsActive,
  reelPosterCaption,
  reelPosterSrc,
  reelRunProgress,
  reelRunProgressWidth,
  reelStateLine,
  reelStateMeta,
  reelTitle,
  reelVersionTag,
} from "~/lib/reel-labels";
import { useBackgroundReelUploadStore } from "~/stores/backgroundReelUpload";
import { useLocalSourcePreviewStore } from "~/stores/localSourcePreview";
import { useReelSelectionStore } from "~/stores/reelSelection";
import type { ReelSummary } from "~/types/reel";

const props = defineProps<{
  reels: ReelSummary[];
  emptyMessage: string;
  startingRunIds: Set<string>;
}>();

const emit = defineEmits<{
  run: [reelId: string];
  open: [reelId: string];
  "run-signature": [reelId: string];
  delete: [reelId: string];
}>();

const backgroundUpload = useBackgroundReelUploadStore();
const localSourcePreview = useLocalSourcePreviewStore();
const selection = useReelSelectionStore();

function sourceUploadPercent(reelId: string): number | null {
  return backgroundUpload.progressFor(reelId);
}

function rowStateLine(reel: ReelSummary): string {
  const percent = sourceUploadPercent(reel.id);

  if (percent !== null) {
    return `Uploading ${percent}%`;
  }

  return reelStateLine(reel);
}

function rowProgressWidth(reel: ReelSummary): string | null {
  const percent = sourceUploadPercent(reel.id);

  if (percent !== null) {
    return `${percent}%`;
  }

  return reelRunProgressWidth(reel);
}

function showRowProgress(reel: ReelSummary): boolean {
  return (
    sourceUploadPercent(reel.id) !== null || reelRunProgress(reel) !== null
  );
}

const ROW_STAGGER_CAP = 12;

function isStartingRun(reelId: string, startingRunIds: Set<string>): boolean {
  return startingRunIds.has(reelId);
}

function rowStaggerIndex(reelIndex: number): number {
  return Math.min(reelIndex, ROW_STAGGER_CAP);
}

function thumbSrc(reel: ReelSummary): string | null {
  return reelPosterSrc(reel, localSourcePreview.urlFor(reel.id, 0));
}

function handleRowClick(reel: ReelSummary, event: MouseEvent): void {
  const target = event.target;

  if (
    target instanceof Element &&
    target.closest(".reel-row-overflow-activator, .reel-row-select, .v-overlay")
  ) {
    return;
  }

  if (reel.status === "uploaded") {
    return;
  }

  emit("open", reel.id);
}

function handleAction(reel: ReelSummary, event: MouseEvent): void {
  event.stopPropagation();

  const verb = reelActionVerb(reel);

  if (verb === "Run") {
    emit("run", reel.id);
    return;
  }

  if (verb === "Watch" || verb === "Open" || verb === "View") {
    emit("open", reel.id);
  }
}
</script>

<template>
  <Transition name="reel-list-empty" mode="out-in">
    <p
      v-if="reels.length === 0"
      key="empty"
      class="text-muted-foreground py-10 text-center text-sm"
    >
      {{ emptyMessage }}
    </p>

    <TransitionGroup
      v-else
      key="rows"
      appear
      name="reel-list-row"
      tag="ul"
      class="relative flex flex-col gap-2"
      role="list"
    >
      <li
        v-for="(reel, reelIndex) in reels"
        :key="reel.id"
        :style="{ '--stagger-index': rowStaggerIndex(reelIndex) }"
      >
            <article
              class="reel-row border-border bg-card flex cursor-pointer items-center gap-3 rounded-[14px] border px-3 py-2.5 shadow-sm transition-colors"
              :class="{
                'cursor-default': reel.status === 'uploaded',
                'reel-row--selecting': selection.hasSelection,
                'reel-row--selected': selection.isSelected(reel.id),
              }"
              @click="handleRowClick(reel, $event)"
            >
              <div class="reel-row__thumb-wrap relative shrink-0">
                <div
                  class="reel-row__thumb bg-muted flex h-[52px] w-[38px] items-center justify-center overflow-hidden rounded-lg"
                  :class="{
                    'opacity-60': reelIsActive(reel) && !selection.hasSelection,
                  }"
                >
                  <img
                    v-if="thumbSrc(reel)"
                    :src="thumbSrc(reel)!"
                    alt=""
                    class="pointer-events-none size-full object-cover"
                  />
                  <v-icon
                    v-else
                    :icon="
                      reelIsActive(reel)
                        ? 'lucide:sparkles'
                        : 'lucide:clapperboard'
                    "
                    size="16"
                    class="text-muted-foreground"
                  />
                </div>
                <div class="reel-row-select">
                  <ReelSelectToggle
                    :reel-id="reel.id"
                    :reel-title="reelTitle(reel)"
                  />
                </div>
              </div>

              <div class="reel-row__body min-w-0 flex-1">
                <div class="flex min-w-0 items-center gap-2">
                  <p class="text-foreground truncate text-[13px] font-medium">
                    {{ reelPosterCaption(reel) }}
                  </p>
                  <span
                    v-if="reelVersionTag(reel)"
                    class="text-muted-foreground shrink-0 text-[11px]"
                  >
                    {{ reelVersionTag(reel) }}
                  </span>
                </div>
                <p
                  class="mt-0.5 flex min-w-0 items-center gap-1 truncate text-xs"
                >
                  <span
                    v-if="reelIsActive(reel)"
                    class="bg-primary inline-block size-1.5 shrink-0 animate-pulse rounded-full"
                    aria-hidden="true"
                  />
                  <span
                    class="truncate"
                    :class="
                      reel.status === 'failed'
                        ? 'text-error'
                        : reel.status === 'ready'
                          ? 'text-primary font-medium'
                          : 'text-foreground'
                    "
                  >
                    {{ rowStateLine(reel) }}
                  </span>
                  <template
                    v-if="reelStateMeta(reel) && sourceUploadPercent(reel.id) === null"
                  >
                    <span class="text-muted-foreground shrink-0">·</span>
                    <span class="text-muted-foreground truncate">{{
                      reelStateMeta(reel)
                    }}</span>
                  </template>
                </p>
                <div
                  v-if="showRowProgress(reel)"
                  class="bg-muted mt-2 h-1 overflow-hidden rounded-full"
                  role="progressbar"
                  :aria-valuenow="sourceUploadPercent(reel.id) ?? reelRunProgress(reel)?.current ?? 0"
                  :aria-valuemin="sourceUploadPercent(reel.id) !== null ? 0 : 1"
                  :aria-valuemax="sourceUploadPercent(reel.id) !== null ? 100 : (reelRunProgress(reel)?.total ?? 5)"
                  :aria-label="rowStateLine(reel)"
                >
                  <div
                    class="bg-primary h-full rounded-full transition-[width] duration-300 ease-out"
                    :style="{ width: rowProgressWidth(reel) ?? '0%' }"
                  />
                </div>
              </div>

              <div class="reel-row__actions flex shrink-0 items-center gap-3">
                <span class="text-muted-foreground hidden text-xs sm:inline">{{
                  formatReelRelativeTime(reel.updatedAt)
                }}</span>

                <div class="flex shrink-0 items-center gap-1">
                  <v-btn
                    v-if="reelActionVerb(reel)"
                    variant="outlined"
                    rounded="lg"
                    density="comfortable"
                    class="reel-row-btn"
                    :class="{ 'reel-row-btn--open': reel.status === 'ready' }"
                    :loading="isStartingRun(reel.id, startingRunIds)"
                    @click="handleAction(reel, $event)"
                  >
                    {{ reelActionVerb(reel) }}
                  </v-btn>
                  <ReelRowOverflowMenu
                    :busy="
                      reelIsActive(reel) ||
                      isStartingRun(reel.id, startingRunIds)
                    "
                    :reel-title="reelTitle(reel)"
                    @run-signature="emit('run-signature', reel.id)"
                    @delete="emit('delete', reel.id)"
                  />
                </div>
              </div>
            </article>
          </li>
    </TransitionGroup>
  </Transition>
</template>

<style scoped>
.reel-row-select {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  opacity: 0;
  pointer-events: none;
  transition: opacity 160ms ease;
}

.reel-row:hover .reel-row-select,
.reel-row--selecting .reel-row-select,
.reel-row--selected .reel-row-select {
  opacity: 1;
  pointer-events: auto;
}

.reel-row-btn {
  min-width: 4.5rem;
}

.reel-row-btn--open {
  background-color: var(--foreground) !important;
  border-color: var(--foreground) !important;
  color: var(--background) !important;
}

.reel-row-btn--open :deep(.v-btn__overlay) {
  opacity: 0;
}

.reel-list-empty-enter-active,
.reel-list-empty-leave-active {
  transition: opacity 180ms ease;
}

.reel-list-empty-enter-from,
.reel-list-empty-leave-to {
  opacity: 0;
}

.reel-list-row-enter-active,
.reel-list-row-appear-active {
  transition:
    opacity 620ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 620ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: calc(var(--stagger-index, 0) * 90ms);
}

.reel-list-row-enter-from,
.reel-list-row-appear-from {
  opacity: 0;
  transform: translateX(-20px);
}

.reel-list-row-enter-active .reel-row__thumb,
.reel-list-row-appear-active .reel-row__thumb,
.reel-list-row-enter-active .reel-row__body,
.reel-list-row-appear-active .reel-row__body,
.reel-list-row-enter-active .reel-row__actions,
.reel-list-row-appear-active .reel-row__actions {
  transition:
    opacity 480ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 480ms cubic-bezier(0.22, 1, 0.36, 1);
}

.reel-list-row-enter-from .reel-row__thumb,
.reel-list-row-appear-from .reel-row__thumb,
.reel-list-row-enter-from .reel-row__body,
.reel-list-row-appear-from .reel-row__body,
.reel-list-row-enter-from .reel-row__actions,
.reel-list-row-appear-from .reel-row__actions {
  opacity: 0;
  transform: translateX(-8px);
}

.reel-list-row-enter-active .reel-row__thumb,
.reel-list-row-appear-active .reel-row__thumb {
  transition-delay: calc(var(--stagger-index, 0) * 90ms + 40ms);
}

.reel-list-row-enter-active .reel-row__body,
.reel-list-row-appear-active .reel-row__body {
  transition-delay: calc(var(--stagger-index, 0) * 90ms + 90ms);
}

.reel-list-row-enter-active .reel-row__actions,
.reel-list-row-appear-active .reel-row__actions {
  transition-delay: calc(var(--stagger-index, 0) * 90ms + 140ms);
}

.reel-list-group-leave-active,
.reel-list-row-leave-active {
  transition:
    opacity 120ms ease,
    transform 120ms ease;
  transition-delay: 0ms;
}

.reel-list-row-leave-active {
  position: absolute;
  z-index: 0;
  width: 100%;
  pointer-events: none;
}

.reel-list-group-leave-to,
.reel-list-row-leave-to {
  opacity: 0;
  transform: scale(0.98);
}

.reel-list-group-move,
.reel-list-row-move {
  transition: transform 180ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .animate-pulse {
    animation: none;
  }

  .bg-primary.h-full.rounded-full {
    transition: none;
  }

  .reel-list-empty-enter-active,
  .reel-list-empty-leave-active,
  .reel-list-group-leave-active,
  .reel-list-group-move,
  .reel-list-row-enter-active,
  .reel-list-row-appear-active,
  .reel-list-row-leave-active,
  .reel-list-row-move,
  .reel-list-row-enter-active .reel-row__thumb,
  .reel-list-row-appear-active .reel-row__thumb,
  .reel-list-row-enter-active .reel-row__body,
  .reel-list-row-appear-active .reel-row__body,
  .reel-list-row-enter-active .reel-row__actions,
  .reel-list-row-appear-active .reel-row__actions,
  .reel-row-select {
    transition: none;
    transition-delay: 0ms;
  }
}
</style>
