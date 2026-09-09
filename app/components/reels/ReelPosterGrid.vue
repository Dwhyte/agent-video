<script setup lang="ts">


import DotMatrixSpinner from '~/components/DotMatrixSpinner.vue';
import ReelRowOverflowMenu from '~/components/reels/ReelRowOverflowMenu.vue';
import ReelSelectToggle from '~/components/reels/ReelSelectToggle.vue';
import { useReelsRefresh } from '~/composables/useReelsRefresh';
import { formatTimestamp } from '~/lib/mediaUpload';
import {
    REEL_POSTER_CARD_MIN_WIDTH,
    reelCanOpenEditor,
    reelIsActive,
    reelPosterAgentLine,
    reelPosterCaption,
    reelPosterSrc,
    reelPosterState,
    reelPosterStateLabel,
    reelPosterVersion,
    reelTitle,
} from '~/lib/reel-labels';
import { useBackgroundReelUploadStore } from '~/stores/backgroundReelUpload';
import { useLocalSourcePreviewStore } from '~/stores/localSourcePreview';
import { useReelSelectionStore } from '~/stores/reelSelection';
import type { ReelSummary } from '~/types/reel';

withDefaults(
    defineProps<{
        reels: ReelSummary[];
        layout?: 'scroll' | 'wrap';
        startingRunIds?: Set<string>;
    }>(),
    {
        layout: 'wrap',
        startingRunIds: () => new Set(),
    },
);

const emit = defineEmits<{
    run: [reelId: string];
    'run-signature': [reelId: string];
    delete: [reelId: string];
}>();

function isStartingRun(reelId: string, startingRunIds: Set<string>): boolean {
    return startingRunIds.has(reelId);
}

const localSourcePreview = useLocalSourcePreviewStore();
const backgroundUpload = useBackgroundReelUploadStore();
const selection = useReelSelectionStore();
const { notifyReelsChanged } = useReelsRefresh();

const posterLoadStates = ref<Record<string, 'loading' | 'loaded' | 'error'>>({});
const posterErrorRetried = new Set<string>();

function posterLoadKey(reel: ReelSummary): string | null {
    const src = posterSrc(reel);

    return src ? `${reel.id}::${src}` : null;
}

function isPosterLoaded(reel: ReelSummary): boolean {
    const key = posterLoadKey(reel);

    return key ? posterLoadStates.value[key] === 'loaded' : false;
}

function showPosterLoader(reel: ReelSummary): boolean {
    if (sourceUploadPercent(reel.id) !== null) {
        return true;
    }

    if (reelIsActive(reel)) {
        return true;
    }

    const src = posterSrc(reel);

    if (!src) {
        return false;
    }

    const key = posterLoadKey(reel);

    if (!key) {
        return false;
    }

    const state = posterLoadStates.value[key];

    return state !== 'loaded' && state !== 'error';
}

function markPosterLoaded(reel: ReelSummary): void {
    const key = posterLoadKey(reel);

    if (!key) {
        return;
    }

    posterLoadStates.value = {
        ...posterLoadStates.value,
        [key]: 'loaded',
    };
}

function markPosterError(reel: ReelSummary): void {
    const key = posterLoadKey(reel);

    if (!key) {
        return;
    }

    posterLoadStates.value = {
        ...posterLoadStates.value,
        [key]: 'error',
    };

    if (!posterErrorRetried.has(key)) {
        posterErrorRetried.add(key);
        notifyReelsChanged();
    }
}

function sourceUploadPercent(reelId: string): number | null {
    return backgroundUpload.progressFor(reelId);
}

function posterAgentLine(reel: ReelSummary): string | null {
    const percent = sourceUploadPercent(reel.id);

    if (percent !== null) {
        return `Uploading ${percent}%`;
    }

    return reelPosterAgentLine(reel);
}

function showPosterProgress(reel: ReelSummary): boolean {
    return sourceUploadPercent(reel.id) !== null;
}

function posterProgressWidth(reel: ReelSummary): string {
    const percent = sourceUploadPercent(reel.id);

    return percent !== null ? `${percent}%` : '0%';
}

function posterPillLabel(reel: ReelSummary): string {
    const percent = sourceUploadPercent(reel.id);

    if (percent !== null) {
        return `Uploading ${percent}%`;
    }

    return reelPosterStateLabel(reelPosterState(reel.status));
}

function posterSrc(reel: ReelSummary): string | null {
    return reelPosterSrc(reel, localSourcePreview.urlFor(reel.id, 0));
}

function posterDuration(reel: ReelSummary): string | null {
    const seconds = reel.durationSeconds;

    if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) {
        return null;
    }

    return formatTimestamp(seconds);
}

function showWorkingCap(reel: ReelSummary): boolean {
    return reelPosterState(reel.status) === 'working';
}

function handlePlay(reel: ReelSummary, event: MouseEvent): void {
    if (reelCanOpenEditor(reel)) {
        return;
    }

    event.preventDefault();
    event.stopPropagation();
    emit('run', reel.id);
}

function agentToneClass(reel: ReelSummary): string {
    const state = reelPosterState(reel.status);

    if (state === 'working' || state === 'ready') {
        return 'text-primary-strong';
    }

    return 'text-muted-faint';
}
</script>

<template>
    <TransitionGroup
        appear
        name="reel-poster"
        tag="div"
        class="reel-poster-grid relative"
        :class="layout === 'scroll' ? 'reel-poster-grid--scroll flex overflow-x-auto pb-2' : 'reel-poster-grid--wrap'"
        :style="{
            '--reel-poster-card-min-width': `${REEL_POSTER_CARD_MIN_WIDTH}px`,
        }"
    >
        <div
            v-for="(reel, index) in reels"
            :key="reel.id"
            class="reel-poster-card group"
            :class="{
                'reel-poster-card--lead': index === 0,
                'reel-poster-card--selecting': selection.hasSelection,
                'reel-poster-card--selected': selection.isSelected(reel.id),
            }"
            :style="{ '--stagger-index': index }"
        >
            <div class="reel-poster-card__media-wrap">
                <NuxtLink :to="`/reels/${reel.id}`" class="reel-poster-card__link" :data-state="reelPosterState(reel.status)">
                    <div class="reel-poster-card__frame">
                        <img
                            v-if="posterSrc(reel)"
                            :key="posterLoadKey(reel) ?? reel.id"
                            :src="posterSrc(reel)!"
                            alt=""
                            class="reel-poster-card__media"
                            :class="{ 'reel-poster-card__media--loaded': isPosterLoaded(reel) }"
                            @load="markPosterLoaded(reel)"
                            @error="markPosterError(reel)"
                        />

                        <div v-if="showPosterLoader(reel)" class="reel-poster-card__loader" aria-hidden="true">
                            <DotMatrixSpinner :size="28" class="text-white/90" />
                        </div>

                        <div class="reel-poster-card__ring" aria-hidden="true" />
                        <div v-if="showWorkingCap(reel)" class="reel-poster-card__cap" aria-hidden="true" />
                        <div class="reel-poster-card__fade" aria-hidden="true" />

                        <div class="reel-poster-card__pill">
                            <span class="reel-poster-card__dot" />
                            {{ posterPillLabel(reel) }}
                        </div>

                        <div
                            v-if="showPosterProgress(reel)"
                            class="reel-poster-card__upload-progress"
                            role="progressbar"
                            :aria-valuenow="sourceUploadPercent(reel.id) ?? 0"
                            aria-valuemin="0"
                            aria-valuemax="100"
                        >
                            <div class="reel-poster-card__upload-progress-fill" :style="{ width: posterProgressWidth(reel) }" />
                        </div>

                        <div v-if="posterDuration(reel)" class="reel-poster-card__dur">
                            {{ posterDuration(reel) }}
                        </div>

                        <div v-if="reelPosterVersion(reel)" class="reel-poster-card__ver">
                            {{ reelPosterVersion(reel) }}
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
                                <v-icon v-else icon="solar:play-bold" size="32" class="reel-poster-card__play-icon" />
                            </button>
                            <div v-else class="reel-poster-card__play" aria-hidden="true">
                                <v-icon icon="solar:play-bold" size="32" class="reel-poster-card__play-icon" />
                            </div>
                        </div>
                    </div>
                </NuxtLink>

                <div class="reel-poster-card__hover-check" @click.stop @mousedown.stop>
                    <ReelSelectToggle
                        :reel-id="reel.id"
                        :reel-title="reelTitle(reel)"
                    />
                </div>

                <div class="reel-poster-card__hover-menu" @click.stop @mousedown.stop>
                    <ReelRowOverflowMenu
                        :busy="isStartingRun(reel.id, startingRunIds)"
                        :reel-title="reelTitle(reel)"
                        @run-signature="emit('run-signature', reel.id)"
                        @delete="emit('delete', reel.id)"
                    >
                        <template #activator="{ props: activatorProps }">
                            <v-btn
                                v-bind="activatorProps"
                                icon="lucide:ellipsis-vertical"
                                variant="flat"
                                rounded="lg"
                                size="small"
                                class="reel-poster-card__menu-btn"
                                aria-label="More actions"
                                @click.stop
                                @mousedown.stop
                            />
                        </template>
                    </ReelRowOverflowMenu>
                </div>
            </div>

            <NuxtLink :to="`/reels/${reel.id}`" class="reel-poster-card__meta" :data-state="reelPosterState(reel.status)">
                <div class="flex flex-col gap-0.5 px-0.5 pt-[9px]">
                    <p class="text-foreground min-w-0 truncate text-sm font-medium tracking-[-0.01em]">
                        {{ reelTitle(reel) }}
                    </p>
                    <p class="text-muted-faint truncate text-[13px]">
                        {{ reelPosterCaption(reel) }}
                    </p>
                    <p
                        v-if="posterAgentLine(reel)"
                        class="mt-0.5 flex min-w-0 items-center gap-[5px] text-[13px] font-medium tracking-[-0.005em]"
                        :class="agentToneClass(reel)"
                    >
                        <DotMatrixSpinner
                            v-if="reelPosterState(reel.status) === 'working' || sourceUploadPercent(reel.id) !== null"
                            :size="16"
                            class="shrink-0"
                        />
                        <span class="min-w-0 truncate">
                            {{ posterAgentLine(reel) }}
                        </span>
                    </p>
                </div>
            </NuxtLink>
        </div>
    </TransitionGroup>
</template>

<style scoped>
.reel-poster-grid {
    --reel-poster-card-min-width: 180px;
}

.reel-poster-grid--wrap {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--reel-poster-card-min-width), 100%), 1fr));
    gap: 16px 14px;
    align-items: start;
    justify-content: start;
}

.reel-poster-grid--scroll {
    gap: 16px;
    scrollbar-width: thin;
    scroll-snap-type: x proximity;
}

.reel-poster-card {
    width: 100%;
    min-width: 0;
    flex: none;
    scroll-snap-align: start;
}

.reel-poster-grid--scroll .reel-poster-card {
    width: var(--reel-poster-card-min-width);
}

.reel-poster-card__media-wrap {
    position: relative;
}

.reel-poster-card__menu-btn {
    width: 26px;
    height: 26px;
    min-width: 26px;
    padding: 0;
    background: rgb(20 20 24 / 0.55) !important;
    color: #fff !important;
    backdrop-filter: blur(6px);
}

.reel-poster-card__menu-btn:hover {
    background: rgb(20 20 24 / 0.72) !important;
}

.reel-poster-card__menu-btn :deep(.v-icon) {
    font-size: 14px;
}

.reel-poster-card__hover-check,
.reel-poster-card__hover-menu {
    position: absolute;
    top: 8px;
    z-index: 3;
    opacity: 0;
    pointer-events: none;
    transition: opacity 160ms ease;
}

.reel-poster-card__hover-check {
    left: 8px;
}

.reel-poster-card__hover-menu {
    right: 8px;
}

.reel-poster-card:hover .reel-poster-card__hover-check,
.reel-poster-card:hover .reel-poster-card__hover-menu,
.reel-poster-card--selecting .reel-poster-card__hover-check,
.reel-poster-card--selected .reel-poster-card__hover-check {
    opacity: 1;
    pointer-events: auto;
}

.reel-poster-card:hover .reel-poster-card__pill,
.reel-poster-card--selecting .reel-poster-card__pill,
.reel-poster-card--selected .reel-poster-card__pill {
    opacity: 0;
}

.reel-poster-card__link,
.reel-poster-card__meta {
    display: block;
    cursor: pointer;
    text-decoration: none;
}

.reel-poster-card__frame {
    position: relative;
    overflow: hidden;
    width: 100%;
    aspect-ratio: 9 / 16;
    height: auto;
    border-radius: 14px;
    background: #141418;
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
    opacity: 0;
    transition: opacity 220ms ease;
}

.reel-poster-card__media--loaded {
    opacity: 1;
}

.reel-poster-card__loader {
    pointer-events: none;
    position: absolute;
    inset: 0;
    z-index: 1;
    display: grid;
    place-items: center;
    background: #141418;
}

.reel-poster-card__ring {
    pointer-events: none;
    position: absolute;
    inset: 0;
    border-radius: 14px;
    box-shadow: inset 0 0 0 1px rgb(20 20 24 / 0.07);
}

.reel-poster-card__link[data-state='ready'] .reel-poster-card__ring {
    box-shadow: inset 0 0 0 1.5px var(--primary-edge);
}

.reel-poster-card__cap {
    pointer-events: none;
    position: absolute;
    top: 0;
    right: 14px;
    left: 14px;
    height: 2.5px;
    border-radius: 0 0 2px 2px;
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
    width: 6px;
    height: 6px;
    border-radius: 50%;
}

.reel-poster-card__link[data-state='working'] .reel-poster-card__pill,
.reel-poster-card__link[data-state='ready'] .reel-poster-card__pill {
    color: var(--primary-deep);
}

.reel-poster-card__link[data-state='working'] .reel-poster-card__pill {
    background: color-mix(in srgb, var(--primary-soft) 96%, transparent);
}

.reel-poster-card__link[data-state='ready'] .reel-poster-card__pill {
    background: rgb(255 255 255 / 0.94);
}

.reel-poster-card__link[data-state='working'] .reel-poster-card__dot,
.reel-poster-card__link[data-state='ready'] .reel-poster-card__dot {
    background: var(--primary);
}

.reel-poster-card__link[data-state='working'] .reel-poster-card__dot {
    animation: reel-poster-pulse 1.1s ease-in-out infinite;
}

.reel-poster-card__link[data-state='raw'] .reel-poster-card__pill {
    color: #4c4c56;
    background: rgb(255 255 255 / 0.9);
}

.reel-poster-card__link[data-state='raw'] .reel-poster-card__dot {
    background: #b4b4bc;
}

.reel-poster-card__link[data-state='live'] .reel-poster-card__pill {
    color: #14663f;
    background: rgb(232 245 238 / 0.95);
}

.reel-poster-card__link[data-state='live'] .reel-poster-card__dot {
    background: #1c8a56;
}

.reel-poster-card__link[data-state='failed'] .reel-poster-card__pill {
    color: #9a2a2a;
    background: rgb(253 237 237 / 0.96);
}

.reel-poster-card__link[data-state='failed'] .reel-poster-card__dot {
    background: #d14343;
}

.reel-poster-card__dur {
    pointer-events: none;
    position: absolute;
    bottom: 8px;
    left: 9px;
    z-index: 1;
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    font-size: 10.5px;
    font-weight: 500;
    color: #fff;
    text-shadow: 0 1px 3px rgb(0 0 0 / 0.5);
}

.reel-poster-card__ver {
    pointer-events: none;
    position: absolute;
    right: 9px;
    bottom: 8px;
    z-index: 1;
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    font-size: 10.5px;
    font-weight: 500;
    color: rgb(255 255 255 / 0.82);
    text-shadow: 0 1px 3px rgb(0 0 0 / 0.5);
}

.reel-poster-card__upload-progress {
    pointer-events: none;
    position: absolute;
    right: 8px;
    bottom: 26px;
    left: 8px;
    height: 3px;
    overflow: hidden;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.28);
}

.reel-poster-card__upload-progress-fill {
    height: 100%;
    border-radius: 999px;
    background: var(--primary);
    transition: width 300ms ease;
}

.reel-poster-card__hover {
    pointer-events: none;
    position: absolute;
    inset: 0;
    border-radius: 14px;
    background: rgb(12 12 16 / 0.18);
    opacity: 0;
    transition: opacity 160ms ease;
}

.reel-poster-card__hover-menu,
.reel-poster-card__play {
    pointer-events: none;
}

.reel-poster-card:hover .reel-poster-card__hover {
    opacity: 1;
    pointer-events: auto;
}

.reel-poster-card:hover .reel-poster-card__hover-menu,
.reel-poster-card:hover .reel-poster-card__play {
    pointer-events: auto;
}

.reel-poster-card__play {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    border: 0;
    background: transparent;
    cursor: pointer;
}

.reel-poster-card__play-icon {
    color: #fff;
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
    0% {
        background-position: 140% 0;
    }

    100% {
        background-position: -40% 0;
    }
}

@keyframes reel-poster-pulse {
    0%,
    100% {
        opacity: 1;
    }

    50% {
        opacity: 0.35;
    }
}

@media (prefers-reduced-motion: reduce) {
    .reel-poster-card__frame,
    .reel-poster-card__hover,
    .reel-poster-card__hover-menu,
    .reel-poster-enter-active,
    .reel-poster-appear-active,
    .reel-poster-leave-active,
    .reel-poster-move {
        transition: none;
    }

    .reel-poster-card:hover .reel-poster-card__frame {
        transform: none;
    }

    .reel-poster-card__link[data-state='working'] .reel-poster-card__cap,
    .reel-poster-card__link[data-state='working'] .reel-poster-card__dot {
        animation: none;
    }
}
</style>
