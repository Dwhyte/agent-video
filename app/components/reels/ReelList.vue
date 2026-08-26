<script setup lang="ts">
import ReelRowOverflowMenu from "~/components/reels/ReelRowOverflowMenu.vue";
import {
  formatReelRelativeTime,
  reelActionVerb,
  reelIsActive,
  reelRunProgress,
  reelRunProgressWidth,
  reelStateLine,
  reelStateMeta,
  reelTitle,
  reelVersionTag,
} from "~/lib/reel-labels";
import { isImageMedia } from "~/lib/mediaKind";
import type { ReelListGroup } from "~/lib/reel-list-groups";
import type { ReelSummary } from "~/types/reel";

const props = defineProps<{
  groups: ReelListGroup[];
  emptyMessage: string;
  startingRunIds: Set<string>;
}>();

const emit = defineEmits<{
  run: [reelId: string];
  open: [reelId: string];
  "run-signature": [reelId: string];
}>();

const ROW_STAGGER_CAP = 12;

function isStartingRun(reelId: string, startingRunIds: Set<string>): boolean {
  return startingRunIds.has(reelId);
}

function rowStaggerIndex(groupIndex: number, reelIndex: number): number {
  let offset = 0;

  for (let i = 0; i < groupIndex; i += 1) {
    offset += props.groups[i]?.reels.length ?? 0;
  }

  return Math.min(offset + reelIndex, ROW_STAGGER_CAP);
}

function isStillPreview(reel: ReelSummary): boolean {
  return isImageMedia(reel.mediaMimeType, reel.mediaUrl);
}

function handleRowClick(reel: ReelSummary): void {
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
      v-if="groups.length === 0"
      key="empty"
      class="text-muted-foreground py-10 text-center text-sm"
    >
      {{ emptyMessage }}
    </p>

    <TransitionGroup
      v-else
      key="groups"
      name="reel-list-group"
      tag="div"
      class="flex flex-col gap-6"
    >
      <section v-for="(group, groupIndex) in groups" :key="group.key">
        <div class="mb-2 flex items-center gap-3">
          <h2
            class="text-muted-foreground shrink-0 text-[11px] font-semibold tracking-wide uppercase"
          >
            {{ group.label }}
            <span class="tabular-nums">{{ group.count }}</span>
          </h2>
          <div class="bg-border h-px min-w-0 flex-1" aria-hidden="true" />
        </div>

        <TransitionGroup
          appear
          name="reel-list-row"
          tag="ul"
          class="relative flex flex-col gap-2"
          role="list"
        >
          <li
            v-for="(reel, reelIndex) in group.reels"
            :key="reel.id"
            :style="{
              '--stagger-index': rowStaggerIndex(groupIndex, reelIndex),
            }"
          >
            <article
              class="border-border bg-card flex cursor-pointer items-center gap-3 rounded-[14px] border px-3 py-2.5 shadow-sm transition-colors"
              :class="{
                'cursor-default': reel.status === 'uploaded',
              }"
              @click="handleRowClick(reel)"
            >
              <div
                class="reel-row__thumb bg-muted flex h-[52px] w-[38px] shrink-0 items-center justify-center overflow-hidden rounded-lg"
                :class="{ 'opacity-60': reelIsActive(reel) }"
              >
                <img
                  v-if="reel.mediaUrl && isStillPreview(reel)"
                  :src="reel.mediaUrl"
                  alt=""
                  class="size-full object-cover"
                />
                <video
                  v-else-if="reel.mediaUrl"
                  :src="reel.mediaUrl"
                  class="size-full object-cover"
                  muted
                  playsinline
                  preload="metadata"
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

              <div class="reel-row__body min-w-0 flex-1">
                <div class="flex min-w-0 items-center gap-2">
                  <p class="text-foreground truncate text-[13px] font-medium">
                    {{ reelTitle(reel) }}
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
                    {{ reelStateLine(reel) }}
                  </span>
                  <template v-if="reelStateMeta(reel)">
                    <span class="text-muted-foreground shrink-0">·</span>
                    <span class="text-muted-foreground truncate">{{
                      reelStateMeta(reel)
                    }}</span>
                  </template>
                </p>
                <div
                  v-if="reelRunProgress(reel)"
                  class="bg-muted mt-2 h-1 overflow-hidden rounded-full"
                  role="progressbar"
                  :aria-valuenow="reelRunProgress(reel)!.current"
                  :aria-valuemin="1"
                  :aria-valuemax="reelRunProgress(reel)!.total"
                  :aria-label="reelStateLine(reel)"
                >
                  <div
                    class="bg-primary h-full rounded-full transition-[width] duration-300 ease-out"
                    :style="{ width: reelRunProgressWidth(reel) ?? '0%' }"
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
                    @run-signature="emit('run-signature', reel.id)"
                  />
                </div>
              </div>
            </article>
          </li>
        </TransitionGroup>
      </section>
    </TransitionGroup>
  </Transition>
</template>

<style scoped>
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
  .reel-list-row-appear-active .reel-row__actions {
    transition: none;
    transition-delay: 0ms;
  }
}
</style>
